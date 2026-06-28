from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional, Any
from uuid import UUID
from datetime import datetime, timezone
from decimal import Decimal
import razorpay

from app.api import dependencies
from app.models.listing import Listing as ListingDBModel
from app.models.user import User as UserModel
from app.models.buyer import Buyer as BuyerModel
from app.models.order import Order as OrderModel
from app.models.delivery import Delivery as DeliveryModel, DeliveryStatus, DispatchStage
from app.models.product import Product as ProductModel
from app.models.auction_winner import AuctionWinner
from app.models.review import Review
from app.schemas.order import OrderResponse, OrderCreate, OrderUpdate
from app.services.notification_service import notification_service
from app.services.matching_service import matching_service
from app.services.wallet_service import wallet_service
from app.services.order_service import order_service
from app.core.config import settings
from app.api.v1.market_utils import (
    calculate_order_logistics,
    populate_order_address,
    notify_low_stock_if_needed
)

router = APIRouter()


async def broadcast_status_update(listing_id: str):
    from app.core.sockets import manager
    await manager.broadcast_to_listing({"type": "STATUS_UPDATE", "listing_id": listing_id}, listing_id)


@router.post("/orders/{order_id}/verify-payment")
def verify_order_payment(
    order_id: UUID,
    payment_data: dict,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Verify purchase payment."""
    db_order = db.query(OrderModel).filter(OrderModel.id == order_id, OrderModel.buyer_id == current_user.id).first()
    if not db_order: raise HTTPException(status_code=404, detail="Order not found")
    if db_order.status == "PAID": return {"status": "success"}

    is_dummy = not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET
    if not is_dummy:
        try:
            client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
            sig_ok = False
            # Step 1: Try HMAC signature verification (preferred)
            try:
                client.utility.verify_payment_signature({
                    'razorpay_order_id': payment_data.get('razorpay_order_id'),
                    'razorpay_payment_id': payment_data.get('razorpay_payment_id'),
                    'razorpay_signature': payment_data.get('razorpay_signature')
                })
                sig_ok = True
            except Exception as sig_err:
                print(f"WARN: Signature verification failed ({sig_err}), falling back to payment fetch...")
                # Step 2: Fallback — fetch payment from Razorpay and check capture status
                try:
                    payment_id = payment_data.get('razorpay_payment_id')
                    if payment_id:
                        payment = client.payment.fetch(payment_id)
                        # Accept if captured and amount matches (within ±1 paise rounding)
                        if payment.get('status') in ('captured', 'authorized'):
                            expected_paise = int(db_order.total_amount * 100)
                            actual_paise = payment.get('amount', 0)
                            if abs(actual_paise - expected_paise) <= 100:  # ≤ ₹1 tolerance
                                sig_ok = True
                                print(f"INFO: Payment {payment_id} verified via fetch fallback (status={payment['status']})")
                except Exception as fetch_err:
                    print(f"ERROR: Payment fetch fallback also failed: {fetch_err}")
            
            if not sig_ok:
                raise HTTPException(status_code=400, detail="Payment verification failed. The payment signature could not be confirmed.")
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))


    db_order.status = "AWAITING_SELLER_CONFIRMATION"
    db_listing = db_order.listing
    db_listing.quantity -= db_order.quantity
    notify_low_stock_if_needed(db, db_listing)

    if db_listing.price_type == "AUCTION":
        winner = db.query(AuctionWinner).filter(
            AuctionWinner.listing_id == db_listing.id, 
            AuctionWinner.buyer_id == db_order.buyer_id, 
            AuctionWinner.status.in_(["PENDING", "AWAITING_PAYMENT"])
        ).first()
        if winner: 
            winner.status, winner.confirmed_at = "CONFIRMED", datetime.now(timezone.utc)
            # Force listing status to SOLD since auction is fully paid
            db_listing.status, db_listing.buyer_id, db_listing.sold_at = "SOLD", current_user.id, datetime.now(timezone.utc)

    if db_listing.quantity <= 0 and db_listing.price_type != "AUCTION":
        db_listing.status, db_listing.buyer_id, db_listing.sold_at = "SOLD", current_user.id, datetime.now(timezone.utc)
    
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(db_listing.id))

    # ── TRIGGER TRUST SCORE HOOKS ──
    try:
        from app.services.credit_score_service import credit_score_service
        # +2 for SUCCESSFUL payment
        credit_score_service.adjust_score(db, current_user.id, "TRUST_SCORE_BUYER_PAYMENT_SUCCESS", "Successful Payment", 2, str(order_id))
    except Exception as e:
        print(f"ERROR: Trust score update failed for buyer payment {current_user.id}: {e}")

    return {"status": "success"}

@router.post("/orders/{order_id}/accept", response_model=OrderResponse)
def accept_order(
    order_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Seller accepts order."""
    clean_id = order_id.replace("order-", "") if order_id.startswith("order-") else order_id
    try: order_uuid = UUID(clean_id)
    except: raise HTTPException(status_code=400, detail="Invalid ID")
        
    db_order = db.query(OrderModel).filter(OrderModel.id == order_uuid).first()
    if not db_order or db_order.listing.seller_user_id != current_user.id: raise HTTPException(status_code=403, detail="Unauthorized")
    if db_order.status not in ["AWAITING_SELLER_CONFIRMATION", "PAID"]: raise HTTPException(status_code=400, detail="Cannot accept")

    db_order.status = "ACCEPTED"
    # NOTE: Quantity was already deducted at payment time (verify-payment endpoint).
    # Do NOT deduct again here — that would double-subtract stock.
    if db_order.listing.quantity <= 0:
        db_order.listing.status = "SOLD"

    db.flush()  # Ensure status change is flushed so start_dispatch queries see it in ACCEPTED state

    try:
        delivery = db_order.delivery
        if not delivery:
            p_lat, p_lng = db_order.listing.pickup_lat, db_order.listing.pickup_lng
            delivery = DeliveryModel(
                order_id=db_order.id,
                status=DeliveryStatus.PENDING,
                pickup_lat=p_lat,
                pickup_lng=p_lng,
                dropoff_lat=db_order.delivery_latitude,
                dropoff_lng=db_order.delivery_longitude,
                dispatch_stage=DispatchStage.AUTO_ASSIGN,
                estimated_price=float(db_order.delivery_fee * Decimal("0.9")) if db_order.delivery_fee else 0.0
            )
            db.add(delivery)
            db.flush()
        
        matching_service.start_dispatch(db, delivery, notify=True)
    except Exception as e:
        import logging
        import traceback
        logging.getLogger(__name__).error(f"[Dispatch Error] Failed to start dispatch for order {db_order.id}: {e}")
        traceback.print_exc()

    db.commit()
    background_tasks.add_task(broadcast_status_update, str(db_order.listing_id))
    notification_service.emit_notification(db, db_order.buyer_id, f"✅ Order for '{db_order.listing.title}' accepted! Your produce will be packed and dispatched soon.", "ORDER_ACCEPTED", f"/marketplace/{db_order.listing_id}?order_id={db_order.id}")
    return db_order

@router.patch("/orders/{order_id}/status", response_model=OrderResponse)
def update_order_status(
    order_id: str,
    status_update: OrderUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Update status (Seller)."""
    clean_id = order_id.replace("order-", "") if order_id.startswith("order-") else order_id
    db_order = db.query(OrderModel).filter(OrderModel.id == UUID(clean_id)).first()
    if not db_order or db_order.listing.seller_user_id != current_user.id: raise HTTPException(status_code=403, detail="Unauthorized")
    
    valid = ["PAID", "ACCEPTED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"]
    if status_update.status not in valid: raise HTTPException(status_code=400, detail="Invalid status")

    if status_update.status in ["SHIPPED", "DELIVERED"]:
        if db_order.delivery_method != "PICKUP" and db_order.delivery:
            raise HTTPException(status_code=400, detail="Cannot manually update this status; a transporter is managing this delivery.")

    old_status = db_order.status
    new_status = status_update.status
    db_order.status = new_status

    # Status-specific side effects
    listing_title = db_order.listing.title
    listing_url = f"/marketplace/{db_order.listing_id}?order_id={db_order.id}"

    if new_status == "PACKED" and old_status != "PACKED":
        notification_service.emit_notification(
            db, db_order.buyer_id,
            f"📦 Your order for '{listing_title}' has been packed and is ready for pickup by the transporter.",
            "ORDER_PACKED", listing_url
        )

    elif new_status == "SHIPPED" and old_status != "SHIPPED":
        # Sync delivery status when seller manually marks shipped
        if db_order.delivery:
            db_order.delivery.status = DeliveryStatus.OUT_FOR_DELIVERY
        notification_service.emit_notification(
            db, db_order.buyer_id,
            f"🚚 Your order for '{listing_title}' is on its way! Expect delivery soon.",
            "ORDER_SHIPPED", listing_url
        )

    elif new_status == "DELIVERED" and old_status != "DELIVERED":
        # Sync delivery status
        if db_order.delivery:
            db_order.delivery.status = DeliveryStatus.DELIVERED
        notification_service.emit_notification(
            db, db_order.buyer_id,
            f"✅ Your order for '{listing_title}' has been marked as delivered. Please confirm receipt!",
            "ORDER_DELIVERED", listing_url
        )
        # Credit seller trust score for completing an order
        try:
            from app.services.credit_score_service import credit_score_service
            credit_score_service.adjust_score(
                db, db_order.listing.seller_user_id,
                "TRUST_SCORE_SELLER_ORDER_COMPLETED", "Order Delivered", 3, str(db_order.id)
            )
        except Exception as e:
            print(f"ERROR: Trust score update failed for seller {db_order.listing.seller_user_id}: {e}")

    elif new_status == "CANCELLED" and old_status != "CANCELLED":
        notification_service.emit_notification(
            db, db_order.buyer_id,
            f"❌ Your order for '{listing_title}' has been cancelled by the seller. Contact support if you have questions.",
            "ORDER_CANCELLED", listing_url
        )

    db.commit()
    background_tasks.add_task(broadcast_status_update, str(db_order.listing_id))
    return db_order

@router.post("/orders/{order_id}/confirm-delivery", response_model=OrderResponse)
def confirm_delivery(
    order_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Confirm delivery (Buyer)."""
    clean_id = order_id.replace("order-", "") if order_id.startswith("order-") else order_id
    db_order = db.query(OrderModel).filter(OrderModel.id == UUID(clean_id)).first()
    if not db_order or db_order.buyer_id != current_user.id: raise HTTPException(status_code=403, detail="Unauthorized")
        
    if db_order.status not in ["DELIVERED", "SHIPPED", "EN_ROUTE"]: raise HTTPException(status_code=400, detail="Cannot confirm")
    
    # Check for open disputes
    from app.models.dispute import Dispute
    open_dispute = db.query(Dispute).filter(
        Dispute.order_id == db_order.id,
        Dispute.status.in_(["OPEN", "IN_REVIEW", "ESCALATED"])
    ).first()
    if open_dispute:
        raise HTTPException(status_code=400, detail="Cannot confirm delivery while a dispute is active")

    if db_order.delivery: db_order.delivery.status = DeliveryStatus.CONFIRMED
    db_order.status = "CONFIRMED"
    
    wallet_service.credit_wallet(db, db_order.id)
    wallet_service.release_escrow_funds(db, db_order.id)
    if db_order.delivery and db_order.delivery.transporter_id:
        order_service.update_transporter_performance(db, db_order.delivery.transporter_id)
    db.commit()
    background_tasks.add_task(broadcast_status_update, str(db_order.listing_id))
    return db_order


@router.get("/my-seller-orders")
def get_seller_orders(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch orders for seller."""
    result = []
    orders = db.query(OrderModel).join(ListingDBModel).options(
        joinedload(OrderModel.listing).joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(OrderModel.listing).joinedload(ListingDBModel.category),
        joinedload(OrderModel.buyer).joinedload(UserModel.buyer_profile),
        joinedload(OrderModel.buyer).joinedload(UserModel.credit_score_record),
        joinedload(OrderModel.delivery)
    ).filter(
        ListingDBModel.seller_user_id == current_user.id,
        OrderModel.status != "PENDING"
    ).order_by(OrderModel.created_at.desc()).offset(skip).limit(limit).all()

    # Bulk-fetch credit note refunds
    order_ids = [o.id for o in orders]
    refund_map = {}
    if order_ids:
        from app.models.dispute import Dispute
        resolved_disputes = db.query(Dispute.order_id, Dispute.refund_amount).filter(
            Dispute.order_id.in_(order_ids),
            Dispute.status.in_(["RESOLVED_REFUNDED", "RESOLVED_PARTIAL"]),
            Dispute.refund_amount > 0
        ).all()
        refund_map = {d.order_id: float(d.refund_amount) for d in resolved_disputes}

    for order in orders:
        l = order.listing
        buyer_user = order.buyer
        buyer_profile = buyer_user.buyer_profile if buyer_user else None
        cs = buyer_user.credit_score if buyer_user else None
        cs_info = {"score": cs.score if hasattr(cs, 'score') else cs.get('score'), "level": cs.level if hasattr(cs, 'level') else cs.get('level')} if cs else None
        order_dict = {
            "id": str(order.id),
            "order_id": str(order.id), 
            "listing_id": str(l.id),
            "title": l.title, 
            "images": l.images or [], 
            "quantity": str(order.quantity), 
            "unit": l.unit, 
            "sold_at": order.created_at.isoformat(),
            "settled_price": str(order.total_price), 
            "status": order.status,
            "buyer_name": f"{buyer_profile.first_name} {buyer_profile.last_name}".strip() if buyer_profile else (buyer_user.username if buyer_user else "Unknown"),
            "buyer_username": buyer_user.username if buyer_user else "unknown",
            "buyer_mobile": buyer_profile.mobile_number if buyer_profile else (buyer_user.mobile_number if buyer_user else None),
            "delivery_id": str(order.delivery.id) if order.delivery else None,
            "delivery_status": (order.delivery.status.value if hasattr(order.delivery.status, 'value') else str(order.delivery.status)) if order.delivery and order.delivery.status else None,
            "credit_note_amount": refund_map.get(order.id),
            "product": {"name": l.product.name} if l.product else None,
            "category": {"name": l.category.name} if l.category else None,
            "district": l.district,
            "state": l.state
        }
        if l.custom_product_name: order_dict["custom_product_name"] = l.custom_product_name
        if l.custom_category_name: order_dict["custom_category_name"] = l.custom_category_name
        result.append(order_dict)
    return result

@router.get("/my-seller-orders/auction")
def get_my_seller_auction_orders(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch seller's auction orders."""
    orders = db.query(OrderModel).join(ListingDBModel).options(
        joinedload(OrderModel.listing).joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(OrderModel.listing).joinedload(ListingDBModel.category),
        joinedload(OrderModel.buyer).joinedload(UserModel.buyer_profile),
        joinedload(OrderModel.buyer).joinedload(UserModel.credit_score_record),
        joinedload(OrderModel.delivery)
    ).filter(
        ListingDBModel.seller_user_id == current_user.id,
        ListingDBModel.price_type == "AUCTION",
        OrderModel.status.notin_(["PENDING", "CANCELLED"])
    ).order_by(OrderModel.created_at.desc()).offset(skip).limit(limit).all()

    # Bulk-fetch reviews to avoid N+1 query
    order_ids = [order.id for order in orders]
    existing_reviews = set()
    if order_ids:
        review_records = db.query(Review.order_id).filter(
            Review.order_id.in_(order_ids),
            Review.reviewer_id == current_user.id,
            Review.transporter_id == None
        ).all()
        existing_reviews = {r[0] for r in review_records}

    result = []
    for order in orders:
        l = order.listing
        buyer_user = order.buyer
        buyer_profile = buyer_user.buyer_profile if buyer_user else None
        cs = buyer_user.credit_score if buyer_user else None
        cs_info = {"score": cs.score if hasattr(cs, 'score') else cs.get('score'), "level": cs.level if hasattr(cs, 'level') else cs.get('level')} if cs else None
        order_dict = {
            "id": str(order.id),
            "order_id": str(order.id), 
            "listing_id": str(l.id), 
            "title": l.title, 
            "images": l.images or [], 
            "quantity": str(order.quantity), 
            "unit": l.unit, 
            "sold_at": order.created_at.isoformat(), 
            "settled_price": str(order.total_price),
            "platform_fee": str(order.platform_fee or "0"),
            "platform_gst": str(order.platform_gst or "0"),
            "buyer_name": f"{buyer_profile.first_name} {buyer_profile.last_name}".strip() if buyer_profile else (buyer_user.username if buyer_user else "Unknown"), 
            "buyer_username": buyer_user.username if buyer_user else "unknown",
            "buyer_mobile": buyer_profile.mobile_number if buyer_profile else (buyer_user.mobile_number if buyer_user else None),
            "delivery_id": str(order.delivery.id) if order.delivery else None,
            "delivery_method": order.delivery_method,
            "product": {"name": l.product.name} if l.product else None,
            "category": {"name": l.category.name} if l.category else None,
            "district": l.district,
            "state": l.state,
            "status": order.status, 
            "is_reviewed": order.id in existing_reviews
        }
        if l.custom_product_name: order_dict["custom_product_name"] = l.custom_product_name
        if l.custom_category_name: order_dict["custom_category_name"] = l.custom_category_name
        result.append(order_dict)
    return result

@router.get("/my-seller-orders/fixed")
def get_my_seller_fixed_orders(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch seller's fixed-price orders."""
    orders = db.query(OrderModel).join(ListingDBModel).options(
        joinedload(OrderModel.listing).joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(OrderModel.listing).joinedload(ListingDBModel.category),
        joinedload(OrderModel.buyer).joinedload(UserModel.buyer_profile),
        joinedload(OrderModel.buyer).joinedload(UserModel.credit_score_record),
        joinedload(OrderModel.delivery)
    ).filter(
        ListingDBModel.seller_user_id == current_user.id,
        ListingDBModel.price_type == "FIXED",
        OrderModel.status.notin_(["PENDING", "CANCELLED"])
    ).order_by(OrderModel.created_at.desc()).offset(skip).limit(limit).all()

    # Bulk-fetch reviews to avoid N+1 query
    order_ids = [order.id for order in orders]
    existing_reviews = set()
    if order_ids:
        review_records = db.query(Review.order_id).filter(
            Review.order_id.in_(order_ids),
            Review.reviewer_id == current_user.id,
            Review.transporter_id == None
        ).all()
        existing_reviews = {r[0] for r in review_records}

    result = []
    for order in orders:
        l = order.listing
        buyer_user = order.buyer
        buyer_profile = buyer_user.buyer_profile if buyer_user else None
        cs = buyer_user.credit_score if buyer_user else None
        cs_info = {"score": cs.score if hasattr(cs, 'score') else cs.get('score'), "level": cs.level if hasattr(cs, 'level') else cs.get('level')} if cs else None
        order_dict = {
            "id": str(order.id),
            "order_id": str(order.id), 
            "listing_id": str(l.id), 
            "title": l.title, 
            "images": l.images or [], 
            "quantity": str(order.quantity), 
            "unit": l.unit, 
            "sold_at": order.created_at.isoformat(), 
            "settled_price": str(order.total_price), 
            "platform_fee": str(order.platform_fee or "0"),
            "platform_gst": str(order.platform_gst or "0"),
            "status": order.status, 
            "buyer_name": f"{buyer_profile.first_name} {buyer_profile.last_name}".strip() if buyer_profile else (buyer_user.username if buyer_user else "Unknown"),
            "buyer_username": buyer_user.username if buyer_user else "unknown",
            "buyer_mobile": buyer_profile.mobile_number if buyer_profile else (buyer_user.mobile_number if buyer_user else None),
            "delivery_id": str(order.delivery.id) if order.delivery else None,
            "delivery_method": order.delivery_method,
            "product": {"name": l.product.name} if l.product else None,
            "category": {"name": l.category.name} if l.category else None,
            "district": l.district,
            "state": l.state,
            "is_reviewed": order.id in existing_reviews
        }
        if l.custom_product_name: order_dict["custom_product_name"] = l.custom_product_name
        if l.custom_category_name: order_dict["custom_category_name"] = l.custom_category_name
        result.append(order_dict)
    return result
