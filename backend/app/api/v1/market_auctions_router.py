from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks, WebSocket
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import cast, Numeric, func
from typing import List, Optional, Any
from uuid import UUID
from datetime import datetime, timezone, timedelta
from decimal import Decimal
import uuid
# pyrefly: ignore [missing-import]
import razorpay

from app.api import dependencies
from app.models.listing import Listing as ListingDBModel
from app.models.user import User as UserModel
from app.models.bid import Bid as BidModel
from app.models.auction_winner import AuctionWinner
from app.models.participation_fee import ParticipationFee
from app.models.setting import AppSetting
from app.models.order import Order as OrderModel
from app.models.delivery import Delivery as DeliveryModel, DeliveryStatus, DispatchStage
from app.models.notification import Notification as NotificationModel
from app.models.product import Product as ProductModel
from app.schemas.listing_bid import Bid, BidCreate
from app.schemas.auction import ParticipationFeeResponse, CategorizedBidsResponse
from app.schemas.order import OrderResponse, OrderCreate
from app.services.notification_service import notification_service
from app.services.wallet_service import wallet_service
from app.services.matching_service import matching_service
from app.core.sockets import manager
from app.core.config import settings
from app.api.v1.market_utils import (
    calculate_order_logistics,
    populate_order_address,
    trigger_auction_failover
)

router = APIRouter()

async def broadcast_new_bid(message: dict, listing_id: str):
    """Helper to broadcast bids across the WebSocket manager."""
    await manager.broadcast_to_listing(message, listing_id)

async def broadcast_status_update(listing_id: str):
    """Helper to broadcast status updates across the WebSocket manager."""
    await manager.broadcast_to_listing({"type": "STATUS_UPDATE", "listing_id": listing_id}, listing_id)

@router.post("/listings/{listing_id}/bids", response_model=Bid)
def place_bid(
    listing_id: UUID,
    bid_in: BidCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Place a new bid on an auction listing."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not listing: raise HTTPException(status_code=404, detail="Listing not found")
    if listing.price_type != "AUCTION": raise HTTPException(status_code=400, detail="Not an auction")
    if listing.status != "ACTIVE": raise HTTPException(status_code=400, detail="Auction not active")
    
    if listing.auction_end_time:
        if datetime.now(timezone.utc) > listing.auction_end_time.replace(tzinfo=timezone.utc):
            raise HTTPException(status_code=400, detail="Auction has ended")
    
    if listing.seller_user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Sellers cannot bid on their own listings")
    
    if not current_user.buyer_profile or not current_user.buyer_profile.id_verified:
        raise HTTPException(status_code=403, detail="KYC verification required")
    
    # Participation Fee Logic
    fee_percent = listing.participation_fee_percent
    if fee_percent is None:
        fee_setting = db.query(AppSetting).filter(AppSetting.key == "auction_participation_fee_percent").first()
        fee_percent = Decimal(fee_setting.value) if fee_setting else Decimal("1.0")
    
    fee_percent = Decimal(str(fee_percent))
    if fee_percent != 0:
        fee_paid = db.query(ParticipationFee).filter(ParticipationFee.listing_id == listing_id, ParticipationFee.buyer_id == current_user.id, ParticipationFee.status == "PAID").first()
        if not fee_paid:
            fee_amount = (listing.base_price * abs(fee_percent)) / Decimal("100.0")
            if fee_percent > 0:
                if wallet_service.debit_buyer_wallet(db, current_user.buyer_profile.buyer_id, fee_amount, f"Participation Fee for {listing.title[:20]}"):
                    db_fee = ParticipationFee(listing_id=listing_id, buyer_id=current_user.id, amount=fee_amount, status="PAID", transaction_id=f"WALLET-{uuid.uuid4().hex[:8].upper()}")
                    db.add(db_fee)
                else:
                    raise HTTPException(status_code=403, detail=f"Participation fee of ₹{fee_amount:.2f} must be paid.")
            else:
                db_fee = ParticipationFee(listing_id=listing_id, buyer_id=current_user.id, amount=-fee_amount, status="PAID", reward_credited=False, transaction_id=f"REWARD-PEND-{uuid.uuid4().hex[:8].upper()}")
                db.add(db_fee)
            db.commit()

    # ── Dynamic Bid Limits (Admin-Configurable) ──
    min_pct_setting = db.query(AppSetting).filter(AppSetting.key == "auction_min_bid_percentage").first()
    min_bid_pct = Decimal(min_pct_setting.value) if min_pct_setting else Decimal("50.0")
    min_allowed_bid = (listing.base_price * min_bid_pct) / Decimal("100.0")

    max_mult_setting = db.query(AppSetting).filter(AppSetting.key == "auction_max_bid_multiplier").first()
    max_bid_mult = Decimal(max_mult_setting.value) if max_mult_setting else Decimal("2.0")
    max_allowed_bid = listing.base_price * max_bid_mult

    if bid_in.amount < min_allowed_bid:
        raise HTTPException(status_code=400, detail=f"Minimum bid is ₹{min_allowed_bid:.2f} ({min_bid_pct}% of base price ₹{listing.base_price:.2f}).")
    if bid_in.amount > max_allowed_bid:
        raise HTTPException(status_code=400, detail=f"Maximum bid is ₹{max_allowed_bid:.2f} ({max_bid_mult}x of base price ₹{listing.base_price:.2f}).")

    # Uniqueness check
    existing = db.query(BidModel).filter(BidModel.listing_id == listing_id, cast(BidModel.amount, Numeric) == cast(bid_in.amount, Numeric)).first()
    if existing: raise HTTPException(status_code=400, detail="Amount already bid.")

    previous_highest_bid = db.query(BidModel).filter(BidModel.listing_id == listing_id).order_by(cast(BidModel.amount, Numeric).desc()).first()

    db_bid = BidModel(listing_id=listing_id, bidder_id=current_user.id, amount=bid_in.amount, auto_accept=bid_in.auto_accept)
    db.add(db_bid)
    db.commit()
    db.refresh(db_bid)
    
    bidder_username = current_user.username or f"User {db_bid.bidder_id}"
    db_bid.bidder_username = bidder_username

    if previous_highest_bid and previous_highest_bid.bidder_id != current_user.id and bid_in.amount > previous_highest_bid.amount:
        notification_service.emit_notification(
            db, 
            previous_highest_bid.bidder_id, 
            f"You have been outbid on '{listing.title}'! The new highest bid is ₹{bid_in.amount:.2f}.", 
            "OUTBID_NOTIFICATION", 
            f"/marketplace/{listing_id}"
        )

    message = {"type": "NEW_BID", "amount": str(db_bid.amount), "bidder_id": db_bid.bidder_id, "bidder_username": bidder_username, "timestamp": db_bid.timestamp.isoformat()}
    background_tasks.add_task(broadcast_new_bid, message, str(listing_id))
    return db_bid

@router.post("/listings/{listing_id}/participation-fee", response_model=ParticipationFeeResponse)
def pay_participation_fee(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Explicitly pay participation fee."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not listing: raise HTTPException(status_code=404, detail="Listing not found")
    if listing.price_type != "AUCTION": raise HTTPException(status_code=400, detail="Not an auction")
    if not current_user.buyer_profile or not current_user.buyer_profile.id_verified: raise HTTPException(status_code=403, detail="KYC required")

    existing = db.query(ParticipationFee).filter(ParticipationFee.listing_id == listing_id, ParticipationFee.buyer_id == current_user.id).first()
    if existing and existing.status == "PAID": return existing

    if listing.seller_user_id == current_user.id: raise HTTPException(status_code=400, detail="Sellers cannot participate.")

    fee_percent = listing.participation_fee_percent
    if fee_percent is None:
        fee_setting = db.query(AppSetting).filter(AppSetting.key == "auction_participation_fee_percent").first()
        fee_percent = Decimal(fee_setting.value) if fee_setting else Decimal("1.0")
    
    if fee_percent <= 0:
        reward_amount = (listing.base_price * abs(fee_percent)) / Decimal("100.0") if fee_percent < 0 else Decimal("0.00")
        db_fee = ParticipationFee(listing_id=listing_id, buyer_id=current_user.id, amount=-reward_amount, status="PAID", reward_credited=False, transaction_id=f"REWARD-{uuid.uuid4().hex[:8].upper()}")
        db.add(db_fee)
        db.commit()
        db.refresh(db_fee)
        return db_fee

    fee_amount = (listing.base_price * fee_percent) / Decimal("100.0")
    # Try Wallet
    if wallet_service.debit_buyer_wallet(db, current_user.buyer_profile.buyer_id, Decimal(fee_amount), f"Fee for {listing.title[:20]}"):
        db_fee = ParticipationFee(listing_id=listing_id, buyer_id=current_user.id, amount=Decimal(fee_amount), status="PAID", transaction_id=f"WALLET-{uuid.uuid4().hex[:8].upper()}")
        db.add(db_fee)
        db.commit()
        db.refresh(db_fee)
        return db_fee

    # Fallback to Razorpay
    is_dummy = not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET
    razorpay_order_id = None
    if not is_dummy:
        try:
            client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
            razorpay_order = client.order.create({"amount": int(fee_amount * 100), "currency": "INR", "payment_capture": 1})
            razorpay_order_id = razorpay_order['id']
        except: is_dummy = True

    db_fee = ParticipationFee(listing_id=listing_id, buyer_id=current_user.id, amount=Decimal(fee_amount), status="PENDING" if not is_dummy else "PAID", transaction_id=razorpay_order_id or f"DUMMY-{uuid.uuid4().hex[:8].upper()}")
    db.add(db_fee)
    db.commit()
    db.refresh(db_fee)
    return db_fee

@router.post("/listings/{listing_id}/participation-fee/verify")
def verify_participation_fee_payment(
    listing_id: UUID,
    payment_data: dict,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Verify participation fee Razorpay payment."""
    fee_record = db.query(ParticipationFee).filter(ParticipationFee.listing_id == listing_id, ParticipationFee.buyer_id == current_user.id).first()
    if not fee_record: raise HTTPException(status_code=404, detail="Record not found")
    
    is_dummy = not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET
    if is_dummy:
        fee_record.status = "PAID"
        db.commit()
        return {"status": "success"}
        
    try:
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        sig_ok = False
        # Step 1: HMAC signature verification
        try:
            client.utility.verify_payment_signature({
                'razorpay_order_id': payment_data.get('razorpay_order_id'),
                'razorpay_payment_id': payment_data.get('razorpay_payment_id'),
                'razorpay_signature': payment_data.get('razorpay_signature')
            })
            sig_ok = True
        except Exception as sig_err:
            print(f"WARN: Fee signature verification failed ({sig_err}), trying payment fetch fallback...")
            # Step 2: Fallback — fetch payment from Razorpay
            try:
                payment_id = payment_data.get('razorpay_payment_id')
                if payment_id:
                    payment = client.payment.fetch(payment_id)
                    if payment.get('status') in ('captured', 'authorized'):
                        expected_paise = int(fee_record.amount * 100)
                        actual_paise = payment.get('amount', 0)
                        if abs(actual_paise - expected_paise) <= 100:
                            sig_ok = True
                            print(f"INFO: Fee payment {payment_id} verified via fetch fallback")
            except Exception as fetch_err:
                print(f"ERROR: Fee payment fetch fallback failed: {fetch_err}")

        if not sig_ok:
            raise HTTPException(status_code=400, detail="Payment verification failed. Signature could not be confirmed.")

        fee_record.status = "PAID"
        fee_record.transaction_id = payment_data.get('razorpay_payment_id')
        db.commit()
        return {"status": "success"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/listings/{listing_id}/request-winner-confirmation")
def request_winner_confirmation(
    listing_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Seller requests confirmation from Rank 1 winner."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not listing: raise HTTPException(status_code=404, detail="Not found")
    if str(listing.seller_user_id) != str(current_user.id): raise HTTPException(status_code=403, detail="Forbidden")
        
    winner_entry = db.query(AuctionWinner).filter(AuctionWinner.listing_id == listing_id, AuctionWinner.status == "AWAITING_SELLER_REQUEST").order_by(AuctionWinner.rank.asc()).first()
    if not winner_entry: raise HTTPException(status_code=400, detail="No winner awaiting request")

    conf_timeout = listing.winner_confirmation_timeout or int(db.query(AppSetting).filter(AppSetting.key == "winner_confirmation_timeout_minutes").first().value or 5)
    winner_entry.status = "PENDING"
    winner_entry.confirmation_deadline = datetime.now(timezone.utc) + timedelta(minutes=conf_timeout)
    
    from app.services.scheduler_service import scheduler_service
    scheduler_service.schedule_auction_failover(winner_entry.id, winner_entry.confirmation_deadline)
    
    notification_service.emit_notification(db, winner_entry.buyer_id, f"You won '{listing.title}'! Confirm in {conf_timeout}m.", "WINNER_NOTIFICATION", f"/marketplace/{listing_id}")
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(listing_id))
    return {"status": "success", "deadline": winner_entry.confirmation_deadline}

@router.post("/listings/{listing_id}/skip-current-winner")
def skip_current_winner(
    listing_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Seller skips current winner and moves to next rank."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not listing: raise HTTPException(status_code=404, detail="Listing not found")
    if str(listing.seller_user_id) != str(current_user.id): raise HTTPException(status_code=403, detail="Forbidden")

    current_winner = db.query(AuctionWinner).filter(
        AuctionWinner.listing_id == listing_id,
        AuctionWinner.status.in_(["AWAITING_SELLER_REQUEST", "PENDING", "PENDING_BUYER_CONFIRMATION"])
    ).order_by(AuctionWinner.rank.asc()).first()
    
    if not current_winner: raise HTTPException(status_code=400, detail="No active winner to skip")

    current_winner.status = "DECLINED_BY_SELLER"
    trigger_auction_failover(listing_id, current_winner.rank, db)
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(listing_id))
    return {"status": "success", "message": f"Skipped Rank {current_winner.rank} winner"}

@router.post("/listings/{listing_id}/decline-win")
def decline_auction_win(
    listing_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Buyer declines win."""
    winner_entry = db.query(AuctionWinner).filter(AuctionWinner.listing_id == listing_id, AuctionWinner.buyer_id == current_user.id, AuctionWinner.status.in_(["PENDING", "PENDING_BUYER_CONFIRMATION"])).first()
    if not winner_entry: raise HTTPException(status_code=404, detail="Win entry not found")

    winner_entry.status = "DECLINED"
    trigger_auction_failover(listing_id, winner_entry.rank, db)
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(listing_id))
    return {"status": "success"}

@router.get("/listings/{listing_id}/bids-categorized", response_model=CategorizedBidsResponse)
def get_categorized_bids(listing_id: UUID, db: Session = Depends(dependencies.get_db)):
    """Get categorized bids."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    bids = db.query(BidModel).options(joinedload(BidModel.bidder)).filter(BidModel.listing_id == listing_id).order_by(cast(BidModel.amount, Numeric).desc()).all()
    
    above, below = [], []
    for b in bids:
        data = {"amount": b.amount, "bidder_id": b.bidder_id, "bidder_username": b.bidder.username or f"User {b.bidder_id}" if b.bidder else f"User {b.bidder_id}", "timestamp": b.timestamp}
        if b.amount >= listing.base_price: above.append(data)
        else: below.append(data)
    
    above.sort(key=lambda x: x["amount"])
    below.sort(key=lambda x: x["amount"], reverse=True)
    return {"base_price": listing.base_price, "above_base_price": above, "below_base_price": below}

@router.post("/listings/{listing_id}/confirm-win")
def confirm_auction_win(
    listing_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user),
    address_id: Optional[UUID] = None,
    delivery_method: str = Query("DELIVERY")
):
    """Winner accepts and creates order."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    winner_entry = db.query(AuctionWinner).filter(AuctionWinner.listing_id == listing_id, AuctionWinner.buyer_id == current_user.id, AuctionWinner.status.in_(["PENDING", "PENDING_BUYER_CONFIRMATION", "AWAITING_PAYMENT"])).first()
    
    if not winner_entry: raise HTTPException(status_code=400, detail="No win record")
    
    now = datetime.now(timezone.utc)
    deadline = winner_entry.confirmation_deadline
    if deadline and now > (deadline.replace(tzinfo=timezone.utc) if deadline.tzinfo is None else deadline):
        winner_entry.status = "EXPIRED"
        trigger_auction_failover(listing.id, winner_entry.rank, db)
        db.commit()
        background_tasks.add_task(broadcast_status_update, str(listing_id))
        raise HTTPException(status_code=400, detail="Expired")

    if winner_entry.status == "AWAITING_PAYMENT":
        existing_order = db.query(OrderModel).filter(OrderModel.listing_id == listing_id, OrderModel.buyer_id == current_user.id, OrderModel.status == "PENDING").first()
        if existing_order:
            response = OrderResponse.from_orm(existing_order)
            response.razorpay_key_id = settings.RAZORPAY_KEY_ID
            return response
        
        discount_pct = listing.buyer_visible_discount_percent or Decimal("0")
        total_price = winner_entry.bid_amount * (Decimal("1") - (discount_pct / Decimal("100.0")))
        delivery_fee, distance_km, is_rural, pricing = calculate_order_logistics(db=db, listing=listing, quantity=float(listing.quantity), user_id=current_user.id, address_id=address_id, delivery_method=delivery_method, order_value=float(total_price))
        pf_setting = db.query(AppSetting).filter(AppSetting.key == "platform_fee_percent").first()
        pgst_setting = db.query(AppSetting).filter(AppSetting.key == "platform_gst_percent").first()
        lgst_setting = db.query(AppSetting).filter(AppSetting.key == "logistics_gst_percent").first()

        pf_pct = Decimal(pf_setting.value) if pf_setting else Decimal("1.0")
        pgst_pct = Decimal(pgst_setting.value) if pgst_setting else Decimal("18.0")
        lgst_pct = Decimal(lgst_setting.value) if lgst_setting else Decimal("5.0")

        platform_fee = total_price * (pf_pct / Decimal("100"))
        platform_gst = platform_fee * (pgst_pct / Decimal("100"))
        logistics_gst = delivery_fee * (lgst_pct / Decimal("100"))

        total_amount = total_price + delivery_fee + platform_fee + platform_gst + logistics_gst
        is_dummy = not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET
        razorpay_order_id = None
        if not is_dummy:
            try:
                client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
                rz_order = client.order.create({"amount": int(total_amount * 100), "currency": "INR", "payment_capture": 1})
                razorpay_order_id = rz_order['id']
            except: is_dummy = True

        unit_price = winner_entry.bid_amount / listing.quantity if listing.quantity > 0 else winner_entry.bid_amount
        db_order = OrderModel(listing_id=listing_id, buyer_id=current_user.id, quantity=listing.quantity, unit_price=unit_price, total_price=total_price, delivery_fee=delivery_fee, total_amount=total_amount, platform_fee=platform_fee, platform_gst=platform_gst, logistics_gst=logistics_gst, status="PENDING" if not is_dummy else "AWAITING_SELLER_CONFIRMATION", delivery_method=delivery_method, razorpay_order_id=razorpay_order_id)
        populate_order_address(db, db_order, current_user.id, address_id)
        db.add(db_order)
        db.flush()


        if is_dummy:
            listing.quantity, listing.status, listing.buyer_id, listing.sold_at = 0, "SOLD", current_user.id, datetime.now(timezone.utc)
            winner_entry.status, winner_entry.confirmed_at = "CONFIRMED", datetime.now(timezone.utc)
            wallet_service.reward_buyer_participation(db, listing.id)
        
        db.commit()
        background_tasks.add_task(broadcast_status_update, str(listing_id))
        response = OrderResponse.from_orm(db_order)
        response.razorpay_key_id = settings.RAZORPAY_KEY_ID
        return response

    winner_entry.status = "BUYER_ACCEPTED"
    conf_timeout = listing.winner_confirmation_timeout or int(db.query(AppSetting).filter(AppSetting.key == "winner_confirmation_timeout_minutes").first().value or 5)
    winner_entry.confirmation_deadline = datetime.now(timezone.utc) + timedelta(minutes=conf_timeout)
    
    from app.services.scheduler_service import scheduler_service
    scheduler_service.schedule_auction_failover(winner_entry.id, winner_entry.confirmation_deadline)
    
    notification_service.emit_notification(db, listing.seller_user_id, f"Buyer accepted bid for '{listing.title}'. Please approve within {conf_timeout} minutes.", "WINNER_CONFIRMATION", f"/marketplace/{listing.id}")
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(listing_id))
    return {"status": "success"}

@router.post("/listings/{listing_id}/decline-win")
def decline_auction_win(
    listing_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Winner declines their auction win, automatically moving to the next bidder."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
        
    winner_entry = db.query(AuctionWinner).filter(
        AuctionWinner.listing_id == listing_id, 
        AuctionWinner.buyer_id == current_user.id, 
        AuctionWinner.status.in_(["PENDING", "PENDING_BUYER_CONFIRMATION"])
    ).first()
    
    if not winner_entry:
        raise HTTPException(status_code=400, detail="No active win record to decline")
        
    winner_entry.status = "DECLINED"
    notification_service.emit_notification(db, listing.seller_user_id, f"Buyer declined their win for '{listing.title}'. Moving to the next bidder.", "WINNER_DECLINED", f"/marketplace/{listing_id}")
    
    trigger_auction_failover(listing.id, winner_entry.rank, db)
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(listing_id))
    return {"status": "success"}

@router.post("/listings/{listing_id}/seller-accept-bid")
def seller_accept_bid(
    listing_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Seller accepts buyer confirmation."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if listing.seller_user_id != current_user.id: raise HTTPException(status_code=403, detail="Forbidden")
    winner_entry = db.query(AuctionWinner).filter(AuctionWinner.listing_id == listing_id, AuctionWinner.status == "BUYER_ACCEPTED").first()
    if not winner_entry: raise HTTPException(status_code=400, detail="No accepted bid")

    timeout = listing.payment_timeout or int(db.query(AppSetting).filter(AppSetting.key == "payment_timeout_minutes").first().value or 15)
    winner_entry.status, winner_entry.confirmation_deadline = "AWAITING_PAYMENT", datetime.now(timezone.utc) + timedelta(minutes=timeout)
    
    from app.services.scheduler_service import scheduler_service
    scheduler_service.schedule_auction_failover(winner_entry.id, winner_entry.confirmation_deadline)
    
    notification_service.emit_notification(db, winner_entry.buyer_id, f"Seller accepted! Pay for '{listing.title}' in {timeout}m.", "PAYMENT_REMINDER", f"/marketplace/{listing_id}")
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(listing_id))
    return {"status": "success"}

@router.post("/listings/{listing_id}/seller-reject-bid")
def seller_reject_bid(
    listing_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Seller rejects buyer confirmation."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if listing.seller_user_id != current_user.id: raise HTTPException(status_code=403, detail="Forbidden")
    winner_entry = db.query(AuctionWinner).filter(AuctionWinner.listing_id == listing_id, AuctionWinner.status.in_(["PENDING_BUYER_CONFIRMATION", "BUYER_ACCEPTED"])).first()
    if not winner_entry: raise HTTPException(status_code=400, detail="No active winner")
    
    winner_entry.status = "DECLINED_BY_SELLER"
    notification_service.emit_notification(db, winner_entry.buyer_id, f"Seller rejected your bid for '{listing.title}'.", "WINNER_REJECTED", f"/marketplace/{listing_id}")
    trigger_auction_failover(listing_id, winner_entry.rank, db)
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(listing_id))
    return {"status": "success"}

@router.post("/listings/{listing_id}/notify-winner")
def notify_winner(listing_id: UUID, db: Session = Depends(dependencies.get_db), current_user = Depends(dependencies.get_current_user)):
    """Notify auction winner."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if str(listing.seller_user_id) != str(current_user.id): raise HTTPException(status_code=403, detail="Forbidden")
    winner_entry = db.query(AuctionWinner).filter(AuctionWinner.listing_id == listing_id, AuctionWinner.status == "PENDING").first()
    if not winner_entry: raise HTTPException(status_code=404, detail="No pending winner")
    notification_service.emit_notification(db, winner_entry.buyer_id, f"You won '{listing.title}'!", "WINNER_NOTIFICATION", f"/marketplace/{listing_id}")
    return {"status": "success"}


@router.post("/listings/{listing_id}/buy-now-auction", response_model=OrderResponse)
def buy_now_auction(
    listing_id: UUID,
    order_in: dict,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Instant purchase for auction listings with a buy-now price."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not listing: raise HTTPException(status_code=404, detail="Listing not found")
    if listing.price_type != "AUCTION": raise HTTPException(status_code=400, detail="Not an auction")
    if not listing.buy_now_price: raise HTTPException(status_code=400, detail="Buy-now price not set")
    if listing.status != "ACTIVE": raise HTTPException(status_code=400, detail="Listing not active")

    if not current_user.buyer_profile or not current_user.buyer_profile.id_verified:
        raise HTTPException(status_code=403, detail="KYC required")
    
    # Calculate logistics
    delivery_fee, distance_km, is_rural, pricing = calculate_order_logistics(
        db=db, listing=listing, quantity=float(listing.quantity), user_id=current_user.id,
        address_id=order_in.get('address_id'), delivery_method=order_in.get('delivery_method', 'DELIVERY'), order_value=float(listing.buy_now_price)
    )
    from app.models.setting import AppSetting
    pf_setting = db.query(AppSetting).filter(AppSetting.key == "platform_fee_percent").first()
    pgst_setting = db.query(AppSetting).filter(AppSetting.key == "platform_gst_percent").first()
    lgst_setting = db.query(AppSetting).filter(AppSetting.key == "logistics_gst_percent").first()

    pf_pct = Decimal(pf_setting.value) if pf_setting else Decimal("1.0")
    pgst_pct = Decimal(pgst_setting.value) if pgst_setting else Decimal("18.0")
    lgst_pct = Decimal(lgst_setting.value) if lgst_setting else Decimal("5.0")

    total_price_decimal = Decimal(str(listing.buy_now_price))
    
    platform_fee = total_price_decimal * (pf_pct / Decimal("100"))
    platform_gst = platform_fee * (pgst_pct / Decimal("100"))
    logistics_gst = delivery_fee * (lgst_pct / Decimal("100"))

    total_amount = total_price_decimal + delivery_fee + platform_fee + platform_gst + logistics_gst
    is_dummy = not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET
    razorpay_order_id = None
    if not is_dummy:
        try:
            client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
            rz_order = client.order.create({"amount": int(total_amount * 100), "currency": "INR", "payment_capture": 1})
            razorpay_order_id = rz_order['id']
        except: is_dummy = True

    unit_price = listing.buy_now_price / listing.quantity if listing.quantity > 0 else listing.buy_now_price
    db_order = OrderModel(listing_id=listing_id, buyer_id=current_user.id, quantity=listing.quantity, unit_price=unit_price, total_price=listing.buy_now_price, delivery_fee=delivery_fee, total_amount=total_amount, platform_fee=platform_fee, platform_gst=platform_gst, logistics_gst=logistics_gst, status="PENDING" if not is_dummy else "AWAITING_SELLER_CONFIRMATION", delivery_method=order_in.get('delivery_method', 'DELIVERY'), razorpay_order_id=razorpay_order_id)
    populate_order_address(db, db_order, current_user.id, order_in.get('address_id'))
    db.add(db_order)
    db.flush()


    if is_dummy:
        listing.quantity, listing.status, listing.buyer_id, listing.sold_at = 0, "SOLD", current_user.id, datetime.now(timezone.utc)
    
    db.commit()
    response = OrderResponse.from_orm(db_order)
    response.razorpay_key_id = settings.RAZORPAY_KEY_ID
    return response

@router.websocket("/ws/listings/{listing_id}")
async def auction_websocket_endpoint(websocket: WebSocket, listing_id: str):
    """WebSocket for real-time auction updates (bids, timers)."""
    await manager.connect(websocket, listing_id)
    try:
        while True:
            # Keep connection alive
            await websocket.receive_text()
    except Exception:
        manager.disconnect(websocket, listing_id)
