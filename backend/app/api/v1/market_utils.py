from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload, selectinload
from sqlalchemy import func, cast, Numeric, or_, and_
from typing import List, Optional, Any
from uuid import UUID
from decimal import Decimal
import os
import shutil
import uuid
import json
from datetime import datetime, timezone, timedelta

from app.models.listing import Listing as ListingDBModel
from app.models.address import Address
from app.models.buyer import Buyer as BuyerModel
from app.models.farmer import Farmer as FarmerModel
from app.models.seller import Seller as SellerModel
from app.models.user import User as UserModel
from app.models.product import Product as ProductModel
from app.models.bid import Bid as BidModel
from app.models.order import Order as OrderModel
from app.models.auction_winner import AuctionWinner
from app.models.participation_fee import ParticipationFee
from app.models.setting import AppSetting
from app.models.certification import Certification, CertificationStatus, CERT_GATED_FARMING_TYPES
from app.core.sockets import manager
from app.services.notification_service import notification_service
from app.services.market_logistics_service import market_logistics_service

def geocode_address_parts(*parts):
    """Resolve a specific address before falling back to broad pincode/district centers."""
    clean_parts = [str(part).strip() for part in parts if part and str(part).strip()]
    if not clean_parts:
        return None, None
    if not any(part.lower() == "india" for part in clean_parts):
        clean_parts.append("India")

    from app.services.geocoding_service import geocoding_service
    return geocoding_service.get_coordinates(", ".join(clean_parts))

def resolve_buyer_coordinates(db: Session, user_id: int, address_id: Optional[UUID] = None):
    """Helper to get coordinates for delivery fee calculation, prioritizing selected address_id."""
    from app.utils.geo_fallbacks import DISTRICT_CENTERS, PINCODE_COORDINATES

    # 1. Try specific address_id override
    if address_id:
        addr = db.query(Address).filter(Address.id == address_id, Address.user_id == user_id).first()
        if addr:
            if addr.latitude and addr.longitude:
                return float(addr.latitude), float(addr.longitude)
            
            # Fallback for address with missing coordinates
            if addr.pincode:
                coords = PINCODE_COORDINATES.get(str(addr.pincode).strip())
                if coords: return coords
            if addr.district:
                name = addr.district.upper().replace("DISTRICT", "").strip()
                coords = DISTRICT_CENTERS.get(name)
                if coords: return coords

    # Check Profiles in order: Buyer -> Farmer -> Seller
    profiles = [
        db.query(BuyerModel).filter(BuyerModel.user_id == user_id).first(),
        db.query(FarmerModel).filter(FarmerModel.user_id == user_id).first(),
        db.query(SellerModel).filter(SellerModel.user_id == user_id).first()
    ]
    
    for p in profiles:
        if not p: continue
        # Try GPS
        if hasattr(p, 'latitude') and p.latitude and hasattr(p, 'longitude') and p.longitude:
            return float(p.latitude), float(p.longitude)
        coords = geocode_address_parts(
            getattr(p, "address", None),
            getattr(p, "village", None),
            getattr(p, "city", None),
            getattr(p, "district", None),
            getattr(p, "state", None),
            getattr(p, "pincode", None),
        )
        if coords and coords[0] and coords[1]:
            return coords
        # Try Pincode
        if hasattr(p, 'pincode') and p.pincode:
            coords = PINCODE_COORDINATES.get(str(p.pincode).strip())
            if coords: return coords
        # Try District
        if hasattr(p, 'district') and p.district:
            name = p.district.upper().replace("DISTRICT", "").strip()
            coords = DISTRICT_CENTERS.get(name)
            if coords: return coords
            
    return None, None

def resolve_pickup_coordinates(db: Session, listing: ListingDBModel):
    """Helper to resolve pickup coordinates with full fallbacks (Unified Address -> GPS -> Pincode -> Dist)."""
    # 1. New Unified Address
    if listing.pickup_address_id and listing.pickup_address:
        addr = listing.pickup_address
        if addr.latitude and addr.longitude:
            return float(addr.latitude), float(addr.longitude)
    
    # 2. Legacy Fallbacks
    data = {
        "pickup_lat": listing.pickup_lat,
        "pickup_lng": listing.pickup_lng,
        "pickup_name": getattr(listing, "pickup_name", None),
        "pickup_village": getattr(listing, "pickup_village", None),
        "pickup_pincode": listing.pickup_pincode,
        "pickup_district": listing.pickup_district,
        "pickup_state": getattr(listing, "pickup_state", None),
        "state": getattr(listing, "state", None),
        "district": listing.district
    }
    return _sync_coordinates_from_data(db, data)

def sync_listing_coordinates(db: Session, data: dict, profile: Any = None):
    """Bridge for create/update listing to use the unified coordinate logic."""
    return _sync_coordinates_from_data(db, data, profile)

def _sync_coordinates_from_data(db: Session, data: dict, profile: Any = None):
    """Internal core for resolving coordinates from a data dictionary."""
    from app.utils.geo_fallbacks import DISTRICT_CENTERS, PINCODE_COORDINATES
    
    # 1. Explicit GPS
    lat = data.get("pickup_lat")
    lng = data.get("pickup_lng")
    if lat and lng:
        try:
            return float(lat), float(lng)
        except (ValueError, TypeError):
            pass

    # 2. Try geocoding from text parts
    coords = geocode_address_parts(
        data.get("pickup_name"),
        data.get("pickup_village"),
        data.get("pickup_district"),
        data.get("pickup_state") or data.get("state"),
        data.get("pickup_pincode"),
    )
    if coords and coords[0] and coords[1]:
        return coords

    # 3. Try Pincode fallback
    pincode = data.get("pickup_pincode")
    if pincode:
        fb_lat, fb_lng = PINCODE_COORDINATES.get(str(pincode).strip(), (None, None))
        if fb_lat: return fb_lat, fb_lng

    # 4. Try District fallback
    district = data.get("pickup_district") or data.get("district")
    if district:
        name = district.upper().replace("DISTRICT", "").strip()
        fb_lat, fb_lng = DISTRICT_CENTERS.get(name, (None, None))
        if fb_lat: return fb_lat, fb_lng

    # 5. Last resort: Profile GPS
    if profile:
        if hasattr(profile, 'latitude') and profile.latitude and hasattr(profile, 'longitude') and profile.longitude:
            return float(profile.latitude), float(profile.longitude)

    return None, None

def calculate_order_logistics(
    db: Session,
    listing: ListingDBModel,
    quantity: float,
    user_id: int,
    address_id: Optional[UUID] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    district: Optional[str] = None,
    pincode: Optional[str] = None,
    delivery_method: str = "DELIVERY",
    order_value: float = 0.0
):
    """Unified helper for delivery fee calculation with robust fallbacks."""
    delivery_fee = Decimal("0.00")
    distance_km = 0.0
    is_rural = False
    
    if delivery_method == "PICKUP":
        return Decimal("0.00"), 0.0, False, {}

    # 1. Coordinate Resolution
    b_lat, b_lng = lat, lng
    from app.utils.geo_fallbacks import DISTRICT_CENTERS, PINCODE_COORDINATES
    
    # 1a. Handle raw overrides (Priority: Lat/Lng -> Pincode -> District)
    if b_lat is None or b_lng is None:
        if pincode:
            b_lat, b_lng = PINCODE_COORDINATES.get(str(pincode).strip(), (None, None))
    if b_lat is None or b_lng is None:
        if district:
            name = district.upper().replace("DISTRICT", "").strip()
            b_lat, b_lng = DISTRICT_CENTERS.get(name, (None, None))
            
    # 1b. Fallback to Address ID or Profile if still missing
    if b_lat is None or b_lng is None:
        b_lat, b_lng = resolve_buyer_coordinates(db, user_id, address_id)
        
    p_lat, p_lng = resolve_pickup_coordinates(db, listing)

    if b_lat is not None and b_lng is not None and p_lat is not None and p_lng is not None:
        # Check Rural status
        addr = None
        if address_id:
            addr = db.query(Address).filter(Address.id == address_id).first()
            if addr and addr.area:
                is_rural = True

        from app.services.market_logistics_service import market_logistics_service
        weight_per_unit = getattr(listing, "weight_in_kg", 1.0) or 1.0
        weight_kg = float(weight_per_unit) * float(quantity)
        
        pricing = market_logistics_service.calculate_delivery_charge(
            db=db,
            pickup_lat=p_lat,
            pickup_lng=p_lng,
            dropoff_lat=b_lat,
            dropoff_lng=b_lng,
            weight_kg=weight_kg,
            order_value=float(order_value),
            is_rural=is_rural
        )
        delivery_fee = Decimal(str(pricing["total_fee"]))
        distance_km = pricing.get("distance_km", 0.0)
        
        # Inject source info for UI debugging
        pricing["calculation_source"] = {
            "pickup": {"lat": p_lat, "lng": p_lng, "pincode": listing.pickup_pincode},
            "delivery": {"lat": b_lat, "lng": b_lng, "pincode": pincode or (getattr(addr, 'pincode', None) if addr else None)}
        }
        
        return delivery_fee, distance_km, is_rural, pricing
        
    return delivery_fee, distance_km, is_rural, {}

def notify_low_stock_if_needed(db: Session, listing: ListingDBModel):
    """Notify seller if stock falls below threshold."""
    # Placeholder for actual notification logic
    if listing.quantity < 5:
        msg = f"Low stock alert for '{listing.title}': only {listing.quantity} {listing.unit} left."
        notification_service.emit_notification(db, listing.seller_user_id, msg, "LOW_STOCK", f"/marketplace/{listing.id}")

def check_listing_verification(l: ListingDBModel, db: Session, preloaded_certs: Optional[List[Certification]] = None) -> bool:
    """Verify if the listing qualifies for a Verified badge based on farmer certifications."""
    if not l.farming_type or l.farming_type not in CERT_GATED_FARMING_TYPES:
        return False
        
    required_cert = CERT_GATED_FARMING_TYPES[l.farming_type]
    
    # Resolve profile IDs (could be farmer, seller, or both)
    seller_user = l.seller
    if not seller_user:
        return False
        
    f_id = seller_user.farmer_profile.farmer_id if seller_user.farmer_profile else None
    s_id = seller_user.seller_profile.seller_id if seller_user.seller_profile else None
    
    if not f_id and not s_id:
        return False
    
    crop_name = (l.product.name if l.product else (l.custom_product_name or l.title)).lower().strip()
    
    # Find valid certificates
    if preloaded_certs is not None:
        valid_certs = [
            c for c in preloaded_certs 
            if c.cert_type == required_cert 
            and c.status == CertificationStatus.VALID 
            and ((f_id and c.farmer_id == f_id) or (s_id and c.seller_id == s_id))
        ]
    else:
        cert_filters = [Certification.cert_type == required_cert, Certification.status == CertificationStatus.VALID]
        if f_id and s_id:
            cert_filters.append(or_(Certification.farmer_id == f_id, Certification.seller_id == s_id))
        elif f_id:
            cert_filters.append(Certification.farmer_id == f_id)
        else:
            cert_filters.append(Certification.seller_id == s_id)
        valid_certs = db.query(Certification).filter(*cert_filters).all()
    
    cur_date = datetime.now().date()
    for cert in valid_certs:
        # Expiry Check
        if not cert.is_non_expirable and cert.expiry_date and cert.expiry_date < cur_date:
            continue
            
        # Coverage Check
        if cert.applies_to_all_crops:
            return True
            
        if cert.crop_names:
            try:
                cert_crops = json.loads(cert.crop_names)
                if any(c.lower().strip() == crop_name for c in cert_crops):
                    return True
            except:
                if crop_name in cert.crop_names.lower():
                    return True
                    
    return False

def check_auction_expiry(db_listing: ListingDBModel, db: Session):
    """Transition auction to SOLD/EXPIRED if end time has passed."""
    if db_listing.price_type != "AUCTION" or db_listing.status != "ACTIVE":
        return db_listing
        
    if not db_listing.auction_end_time:
        return db_listing
        
    now = datetime.now(timezone.utc)
    end_time = db_listing.auction_end_time
    if end_time.tzinfo is None:
        end_time = end_time.replace(tzinfo=timezone.utc)
        
    if now > end_time:
        # Auction has ended!
        # Find all bids sorted by amount (desc) and timestamp (asc)
        all_bids = db.query(
            BidModel.bidder_id, 
            BidModel.amount
        ).filter(
            BidModel.listing_id == db_listing.id
        ).order_by(
            cast(BidModel.amount, Numeric).desc(),
            BidModel.timestamp.asc()
        ).all()
        
        if all_bids:
            db_listing.status = "WINNER_SELECTION" # Mark as winner selection phase
            
            # Get confirmation timeout setting
            conf_timeout_setting = db.query(AppSetting).filter(AppSetting.key == "winner_confirmation_timeout_minutes").first()
            conf_timeout = int(conf_timeout_setting.value) if conf_timeout_setting and conf_timeout_setting.value.isdigit() else 5
            
            # Pre-fetch existing ranks to avoid N+1 queries
            existing_winners = db.query(AuctionWinner.rank).filter(AuctionWinner.listing_id == db_listing.id).all()
            existing_ranks = {w[0] for w in existing_winners}
            
            # Create AuctionWinner entries for all bids (Rank 1 to N)
            for idx, bid_record in enumerate(all_bids):
                bidder_id = bid_record.bidder_id
                amount = bid_record.amount
                
                # Check if entry already exists (idempotency)
                if (idx + 1) not in existing_ranks:
                    winner = AuctionWinner(
                        listing_id=db_listing.id,
                        buyer_id=bidder_id,
                        rank=idx + 1,
                        bid_amount=amount,
                        status="PENDING" if idx == 0 else "AWAITING_PRIOR_WINNER",
                        confirmation_deadline=now + timedelta(minutes=conf_timeout) if idx == 0 else None
                    )
                    db.add(winner)
                    db.flush()
                    
                    if idx == 0 and winner.confirmation_deadline:
                        from app.services.scheduler_service import scheduler_service
                        scheduler_service.schedule_auction_failover(winner.id, winner.confirmation_deadline)
            
            # Notify Rank 1 Winner automatically
            rank1_winner = all_bids[0].bidder_id
            msg = f"You won the auction for '{db_listing.title}'! Please confirm within {conf_timeout} minutes."
            notification_service.emit_notification(db, rank1_winner, msg, "WINNER_NOTIFICATION", f"/marketplace/{db_listing.id}")
            
            # Notify Seller/Farmer
            seller_msg = f"Your auction for '{db_listing.title}' has ended with {len(all_bids)} bids. The winner has been notified to confirm."
            notification_service.emit_notification(db, db_listing.seller_user_id, seller_msg, "AUCTION_ENDED", f"/marketplace/{db_listing.id}")
        else:
            # No bids
            db_listing.status = "EXPIRED"
            msg = f"Your auction for '{db_listing.title}' has expired with no bids."
            notification_service.emit_notification(db, db_listing.seller_user_id, msg, "AUCTION_EXPIRED", f"/marketplace/{db_listing.id}")
        
        # Credit participation rewards if any
        from app.services.wallet_service import wallet_service
        try:
            wallet_service.reward_buyer_participation(db, db_listing.id)
        except Exception as e:
            # Log error and continue so we don't block ending the auction
            print(f"Error rewarding buyer participation: {e}")
            
        db.commit()
    return db_listing

def populate_winner_info(l: ListingDBModel, db: Session, current_user: Any = None, order_id: Optional[str] = None, preloaded_winners: Optional[List[AuctionWinner]] = None, preloaded_user_ordered: Optional[bool] = None):
    """Hydrate listing with winner details for UI logic."""
    l.is_winner = False
    l.winner_status = None
    l.winner_rank = None
    l.winner_deadline = None
    l.is_awaiting_my_confirmation = False
    l.winner = None

    if preloaded_winners is not None:
        winner_entries = sorted([w for w in preloaded_winners if str(w.listing_id) == str(l.id)], key=lambda x: x.rank)
    else:
        winner_entries = db.query(AuctionWinner).options(
            joinedload(AuctionWinner.buyer).joinedload(UserModel.buyer_profile),
            joinedload(AuctionWinner.buyer).joinedload(UserModel.credit_score_record)
        ).filter(AuctionWinner.listing_id == l.id).order_by(AuctionWinner.rank.asc()).all()
    l.winners_list = winner_entries

    # Handle FIXED price winner information
    if l.price_type == "FIXED":
        is_fixed_winner = False
        if current_user:
            if l.buyer_id == current_user.id:
                is_fixed_winner = True
            else:
                if preloaded_user_ordered is not None:
                    order_exists = preloaded_user_ordered
                else:
                    order_exists = db.query(OrderModel).filter(OrderModel.listing_id == l.id, OrderModel.buyer_id == current_user.id).first() is not None
                if order_exists:
                    is_fixed_winner = True
        
        if is_fixed_winner:
            l.is_winner = True
            l.winner_status = "SOLD"
            l.winner = {
                "buyer_id": current_user.id,
                "amount": float(l.base_price),
                "status": "SOLD"
            }
        return

    # Handle AUCTION price winner information
    if current_user:
        is_seller = str(l.seller_user_id) == str(current_user.id)
        my_win = next((w for w in winner_entries if w.buyer_id == current_user.id), None)
        if my_win:
            l.is_winner = True
            l.winner_status = my_win.status
            l.winner_rank = my_win.rank
            l.winner_deadline = my_win.confirmation_deadline
            if my_win.status in ["PENDING", "PENDING_BUYER_CONFIRMATION", "AWAITING_PAYMENT"]:
                l.is_awaiting_my_confirmation = True

        # Build l.winner dict for seller or buyer (the Pydantic schema needs this)
        if is_seller or l.is_winner:
            if l.price_type == "AUCTION":
                # For seller: show the active/current winner; for buyer: show their own entry
                valid_winners = [w for w in winner_entries if w.status not in ["EXPIRED", "DECLINED", "DECLINED_BY_SELLER"]]
                if not is_seller:
                    valid_winners = [w for w in valid_winners if w.buyer_id == current_user.id]
                current_winner = valid_winners[0] if valid_winners else None
                if current_winner:
                    buyer = current_winner.buyer
                    buyer_profile = buyer.buyer_profile if buyer else None
                    cs_info = None
                    cs_record = getattr(buyer, 'credit_score', None)
                    if cs_record:
                        if isinstance(cs_record, dict):
                            cs_info = {
                                "score": cs_record.get("score"),
                                "level": cs_record.get("level"),
                                "last_updated": cs_record.get("last_updated", datetime.now()),
                                "user_id": cs_record.get("user_id", buyer.id)
                            }
                        else:
                            cs_info = {
                                "score": getattr(cs_record, "score", None),
                                "level": getattr(cs_record, "level", None),
                                "last_updated": getattr(cs_record, "last_updated", datetime.now()),
                                "user_id": getattr(cs_record, "user_id", buyer.id)
                            }
                    
                    l.winner = {
                        "id": str(current_winner.id),
                        "buyer_id": current_winner.buyer_id,
                        "bidder_id": current_winner.buyer_id,
                        "amount": float(current_winner.bid_amount),
                        "status": current_winner.status,
                        "rank": current_winner.rank,
                        "deadline": current_winner.confirmation_deadline.isoformat() if current_winner.confirmation_deadline else None,
                        "auto_accept": current_winner.auto_accept,
                        "username": buyer.username if buyer else None,
                        "full_name": f"{buyer_profile.first_name or ''} {buyer_profile.last_name or ''}".strip() if buyer_profile else (buyer.username if buyer else "Buyer"),
                        "mobile_number": buyer_profile.mobile_number if buyer_profile else None,
                        "confirmed_at": current_winner.confirmed_at.isoformat() if current_winner.confirmed_at else None,
                        "timestamp": current_winner.confirmed_at.isoformat() if current_winner.confirmed_at else None,
                        "credit_score": cs_info,
                    }

def trigger_auction_failover(listing_id: UUID, current_rank: int, db: Session):
    """Move auction to the next rank winner. Sets them to AWAITING_SELLER_REQUEST so the seller must review first."""
    next_rank = current_rank + 1
    next_winner = db.query(AuctionWinner).filter(
        AuctionWinner.listing_id == listing_id,
        AuctionWinner.rank == next_rank
    ).first()
    
    if next_winner:
        # AUTOMATICALLY skip the seller review step and request confirmation directly from the next buyer
        next_winner.status = "PENDING"
        
        # Get confirmation timeout setting
        conf_timeout_setting = db.query(AppSetting).filter(AppSetting.key == "winner_confirmation_timeout_minutes").first()
        conf_timeout = int(conf_timeout_setting.value) if conf_timeout_setting and conf_timeout_setting.value.isdigit() else 5
        
        next_winner.confirmation_deadline = datetime.now(timezone.utc) + timedelta(minutes=conf_timeout)
        
        from app.services.scheduler_service import scheduler_service
        scheduler_service.schedule_auction_failover(next_winner.id, next_winner.confirmation_deadline)
        
        # Notify both parties
        listing = db.query(ListingDBModel).get(listing_id)
        notification_service.emit_notification(db, next_winner.buyer_id, f"You won the auction for '{listing.title}'! Please confirm within {conf_timeout} minutes.", "WINNER_NOTIFICATION", f"/marketplace/{listing_id}")
        notification_service.emit_notification(db, listing.seller_user_id, f"Previous winner declined. Rank {next_rank} bidder is now automatically the winner and has been asked to confirm.", "AUCTION_UPDATE", f"/marketplace/{listing_id}")
    else:
        # No more winners
        listing = db.query(ListingDBModel).get(listing_id)
        listing.status = "EXPIRED"
        notification_service.emit_notification(db, listing.seller_user_id, f"All winners for '{listing.title}' have declined or timed out. Auction expired.", "AUCTION_EXPIRED", f"/marketplace/{listing_id}")

def populate_order_address(db: Session, order_obj: OrderModel, buyer_user_id: int, address_id: Optional[UUID] = None):
    """Snapshot the delivery address into the order record."""
    user = db.query(UserModel).filter(UserModel.id == buyer_user_id).first()
    user_mobile = getattr(user, "mobile_number", None) if user else None

    if address_id:
        addr = db.query(Address).filter(Address.id == address_id, Address.user_id == buyer_user_id).first()
        if addr:
            order_obj.delivery_address_id = addr.id
            order_obj.delivery_name = addr.label or (user.full_name if user else "Delivery")
            order_obj.delivery_mobile = user_mobile or "N/A"
            order_obj.delivery_state = addr.state
            order_obj.delivery_district = addr.district
            order_obj.delivery_village = addr.metadata_.get("area", addr.metadata_.get("city")) if addr.metadata_ else None
            order_obj.delivery_pincode = addr.pincode
            
            parts = []
            if addr.metadata_:
                if addr.metadata_.get("house_no"): parts.append(addr.metadata_["house_no"])
                if addr.metadata_.get("street"): parts.append(addr.metadata_["street"])
                if addr.metadata_.get("area"): parts.append(addr.metadata_["area"])
                if addr.metadata_.get("city"): parts.append(addr.metadata_["city"])
            parts.extend([addr.district, addr.state])
            order_obj.delivery_address = ", ".join(filter(None, parts))
            order_obj.delivery_latitude = addr.latitude
            order_obj.delivery_longitude = addr.longitude
            return

    # Fallback to profile
    from app.models.buyer import Buyer
    from app.models.farmer import Farmer
    from app.models.seller import Seller
    
    profile = db.query(Buyer).filter(Buyer.user_id == buyer_user_id).first() or \
              db.query(Farmer).filter(Farmer.user_id == buyer_user_id).first() or \
              db.query(Seller).filter(Seller.user_id == buyer_user_id).first()
              
    if profile:
        user_meta = profile.user.address_metadata if profile.user and profile.user.address_metadata else {}
        order_obj.delivery_name = getattr(profile, "full_name", getattr(user, "full_name", "Buyer"))
        order_obj.delivery_mobile = user_mobile or getattr(profile, "mobile_number", "N/A")
        order_obj.delivery_state = getattr(profile, "state", None)
        order_obj.delivery_district = getattr(profile, "district", None)
        order_obj.delivery_village = user_meta.get("village", user_meta.get("city"))
        order_obj.delivery_pincode = getattr(profile, "pincode", None)
        order_obj.delivery_address = user_meta.get("address", "N/A")
        order_obj.delivery_latitude = getattr(profile, "latitude", None)
        order_obj.delivery_longitude = getattr(profile, "longitude", None)
