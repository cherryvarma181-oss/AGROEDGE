from datetime import timedelta
import asyncio
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, BackgroundTasks, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.orm import Session, selectinload, joinedload
from typing import List, Optional, Any
from app.api import dependencies
from app.api.dependencies import get_current_kyc_verified_transporter
from app.models.user import User
from app.models.transporter import TransporterProfile, KYCStatus
from app.models.delivery import Delivery, DeliveryStatus, DispatchStage, TransporterLocation, DeliveryStatusLog
from app.models.transporter_bid import TransporterBid
from app.models.order import Order
from app.models.listing import Listing
from app.models.buyer import Buyer
# pyrefly: ignore [missing-import]
import razorpay
from app.schemas.transporter import (
    TransporterCreate, 
    TransporterResponse, 
    TransporterKYCUpdate,
    TransporterProfileUpdate
)
from app.schemas.delivery import (
    DeliveryResponse, DeliveryStatusUpdate, 
    BidSubmit, BidResponse,
    LocationUpdate, TrackingResponse
)
from datetime import datetime, timezone, timedelta
from app.services.transporter_service import transporter_service
from app.services.matching_service import matching_service
from app.services.notification_service import notification_service
from app.services.wallet_service import wallet_service
from uuid import UUID
from app.db.session import SessionLocal
from decimal import Decimal
import httpx
from app.core.config import settings

router = APIRouter()
# LOGISTICS ROUTE: Router initialized (log silenced)

def _eager_load_deliveries(query):
    """Apply eager loading to avoid N+1 queries on delivery responses.
    
    Pre-loads the full relationship chain that _build_delivery_response() needs:
    delivery → order → listing → seller/product/category/pickup_address
    delivery → order → buyer → buyer_profile  
    delivery → order → delivery_address_rel
    delivery → transporter → user
    """
    return query.options(
        joinedload(Delivery.order)
            .joinedload(Order.listing)
            .joinedload(Listing.seller)
            .joinedload(User.farmer_profile),
        joinedload(Delivery.order)
            .joinedload(Order.listing)
            .joinedload(Listing.seller)
            .joinedload(User.seller_profile),
        joinedload(Delivery.order)
            .joinedload(Order.listing)
            .joinedload(Listing.product),
        joinedload(Delivery.order)
            .joinedload(Order.listing)
            .joinedload(Listing.pickup_address),
        joinedload(Delivery.order)
            .joinedload(Order.listing)
            .joinedload(Listing.category),
        joinedload(Delivery.order)
            .joinedload(Order.buyer)
            .joinedload(User.buyer_profile),
        joinedload(Delivery.order)
            .joinedload(Order.delivery_address_rel),
        joinedload(Delivery.transporter)
            .joinedload(TransporterProfile.user),
    )

@router.get("/maps-config")
def get_maps_config():
    """Return Google Maps API key for frontend use."""
    return {"key": settings.GOOGLE_MAPS_API_KEY}


@router.get("/mapbox-config")
def get_mapbox_config():
    """Return Mapbox access token for frontend use."""
    return {"token": settings.MAPBOX_ACCESS_TOKEN}


# ========================================================================
#  TRANSPORTER PROFILE ENDPOINTS
# ========================================================================

@router.get("/test")
def test_logistics_router():
    # LOGISTICS ROUTE: Test endpoint accessed (log silenced)

    return {"message": "Logistics router is working"}

@router.post("/register", response_model=TransporterResponse)
def register_transporter(
    *,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user),
    transporter_in: TransporterCreate
):
    """Register current user as a transporter."""
    if current_user.transporter_profile:
        raise HTTPException(
            status_code=400,
            detail="User already has a transporter profile."
        )
    
    if "transporter" not in current_user.roles:
        # Create a new list because SQLAlchemy array mutations can be tricky if not re-assigned
        current_roles = list(current_user.roles) if current_user.roles else []
        current_roles.append("transporter")
        current_user.roles = current_roles
        db.add(current_user)

    # Age validation (18+)
    if transporter_in.date_of_birth:
        dob = transporter_in.date_of_birth
        today = datetime.now()
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        if age < 18:
            raise HTTPException(status_code=400, detail="Transporters must be at least 18 years old.")

    db_transporter = TransporterProfile(
        user_id=current_user.id,
        **transporter_in.dict()
    )
    db.add(db_transporter)
    db.commit()
    db.refresh(db_transporter)

    # ── Write identity back to master User table ──
    # So when this user switches to Farmer/Seller/Buyer, their data pre-fills automatically.
    from app.services.kyc_sync_service import sync_identity_to_user
    sync_identity_to_user(db, current_user.id, transporter_in.dict())
    db.commit()

    tp = db_transporter
    if tp.rating is None: tp.rating = 5.0
    if tp.success_rate is None: tp.success_rate = 100.0
    if tp.acceptance_rate is None: tp.acceptance_rate = 100.0
    if tp.on_time_rate is None: tp.on_time_rate = 100.0
    if tp.trust_score is None: tp.trust_score = 0.0
    if tp.total_completed_trips is None: tp.total_completed_trips = 0
    if tp.is_veteran is None: tp.is_veteran = False

    return tp


@router.get("/profile", response_model=Optional[TransporterResponse])
def get_transporter_profile(
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    if "transporter" not in current_user.roles and not current_user.transporter_profile:
        return None
        
    if not current_user.transporter_profile:
        # Senior Dev UX enhancement: Seamless role switching
        # If the user has base universal identity, auto-instantiate with setup placeholders 
        # so they bypass the massive generic onboarding and go straight to the dashboard.
        if current_user.first_name and current_user.last_name:
            from app.models.transporter import TransporterProfile, BusinessType, VehicleType, KYCStatus
            
            tp = TransporterProfile(
                user_id=current_user.id,
                business_name=f"{current_user.first_name}'s Logistics",
                business_type=BusinessType.OWNER,
                vehicle_type=VehicleType.OPEN,
                vehicle_number="PENDING SETUP",
                capacity_kg=0.0,
                kyc_status=KYCStatus.PENDING
            )
            db.add(tp)
            db.commit()
            db.refresh(tp)
            current_user.transporter_profile = tp
        else:
            return None
    
    tp = current_user.transporter_profile
    if tp.rating is None: tp.rating = 5.0
    if tp.success_rate is None: tp.success_rate = 100.0
    if tp.acceptance_rate is None: tp.acceptance_rate = 100.0
    if tp.on_time_rate is None: tp.on_time_rate = 100.0
    if tp.trust_score is None: tp.trust_score = 0.0
    if tp.total_completed_trips is None: tp.total_completed_trips = 0
    if tp.is_veteran is None: tp.is_veteran = False
    
    return tp

@router.patch("/kyc", response_model=TransporterResponse)
def update_kyc_docs(
    *,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user),
    kyc_in: TransporterKYCUpdate
):
    if not current_user.transporter_profile:
        raise HTTPException(status_code=404, detail="Transporter profile not found")
    
    transporter = current_user.transporter_profile
    for field, value in kyc_in.dict(exclude_unset=True).items():
        setattr(transporter, field, value)
    
    transporter.kyc_status = KYCStatus.PENDING
    db.add(transporter)
    db.commit()
    db.refresh(transporter)
    
    # Notify admins about new KYC submission
    try:
        from app.services.notification_service import notification_service
        notification_service.emit_admin_notification(
            db,
            f"📋 New KYC Submission: Transporter {current_user.username}",
            "ADMIN_KYC_SUBMISSION",
            "/admin/dashboard?tab=transporters"
        )
    except Exception as e:
        print(f"Warning: Failed to send KYC admin notification: {e}")
        
    tp = transporter
    if tp.rating is None: tp.rating = 5.0
    if tp.success_rate is None: tp.success_rate = 100.0
    if tp.acceptance_rate is None: tp.acceptance_rate = 100.0
    if tp.on_time_rate is None: tp.on_time_rate = 100.0
    if tp.trust_score is None: tp.trust_score = 0.0
    if tp.total_completed_trips is None: tp.total_completed_trips = 0
    if tp.is_veteran is None: tp.is_veteran = False
    
    return tp

@router.patch("/profile", response_model=TransporterResponse)
def update_profile(
    *,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user),
    profile_in: TransporterProfileUpdate
):
    if not current_user.transporter_profile:
        raise HTTPException(status_code=404, detail="Transporter profile not found")
    
    transporter = current_user.transporter_profile
    update_data = profile_in.dict(exclude_unset=True)
    
    kyc_fields = {
        "face_photo_url", "license_front_url", "license_back_url", 
        "rc_book_url", "vehicle_insurance_url", "pollution_cert_url", "permit_url", "blank_check_url"
    }
    
    reset_kyc = False
    for field, value in update_data.items():
        old_value = getattr(transporter, field, None)
        if field in kyc_fields and old_value != value:
            reset_kyc = True
        setattr(transporter, field, value)
            
    if reset_kyc:
        transporter.kyc_status = KYCStatus.PENDING
        transporter.is_verified = False
        
    if transporter.date_of_birth:
        dob = transporter.date_of_birth
        today = datetime.now()
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        if age < 18:
            raise HTTPException(status_code=400, detail="Transporters must be at least 18 years old.")

    db.add(transporter)
    db.commit()
    db.refresh(transporter)
    
    # Cascade shared fields to other roles (Write-Through Cache)
    from app.services.kyc_sync_service import sync_shared_fields
    sync_shared_fields(db, current_user.id, update_data, source_role='transporter')
    db.commit() # Commit the cascaded changes
    
    tp = transporter
    if tp.rating is None: tp.rating = 5.0
    if tp.success_rate is None: tp.success_rate = 100.0
    if tp.acceptance_rate is None: tp.acceptance_rate = 100.0
    if tp.on_time_rate is None: tp.on_time_rate = 100.0
    if tp.trust_score is None: tp.trust_score = 0.0
    if tp.total_completed_trips is None: tp.total_completed_trips = 0
    if tp.is_veteran is None: tp.is_veteran = False
    
    return tp


@router.get("/transporter/capacity-utilization")
def get_capacity_utilization(
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Calculate real-time vehicle utilization and safety buffer."""
    tp = current_user.transporter_profile
    if not tp or not tp.is_verified:
        return {
            "vehicle_number": "N/A",
            "max_capacity": 0,
            "current_load": 0,
            "safe_limit": 0,
            "available_capacity": 0,
            "utilization_pct": 0,
            "active_jobs_count": 0,
            "safety_buffer_kg": 0,
            "status": "SAFE"
        }
    # Get all active deliveries with their associated orders eagerly loaded
    active_deliveries = db.query(Delivery).options(joinedload(Delivery.order)).filter(
        Delivery.transporter_id == tp.id,
        Delivery.status.notin_([DeliveryStatus.DELIVERED, DeliveryStatus.CONFIRMED])
    ).all()
    
    current_load = 0.0
    for d in active_deliveries:
        order = d.order
        if order:
            current_load += float(order.quantity)
            
    max_cap = float(tp.capacity_kg) if tp.capacity_kg else 1000.0
    safe_limit = max_cap * 0.9
    utilization_pct = (current_load / max_cap) * 100 if max_cap > 0 else 0
    
    return {
        "vehicle_number": tp.vehicle_number,
        "max_capacity": max_cap,
        "current_load": current_load,
        "safe_limit": safe_limit,
        "available_capacity": max(0, safe_limit - current_load),
        "utilization_pct": utilization_pct,
        "active_jobs_count": len(active_deliveries),
        "safety_buffer_kg": max_cap * 0.1,
        "status": "SAFE" if current_load < safe_limit else "WARNING" if current_load <= max_cap else "OVERLOADED"
    }


@router.get("/transporter/suggested-pooling", response_model=List[dict])
def get_suggested_pooling(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """AI-powered matching for shared freight pooling based on route and capacity."""
    tp = current_user.transporter_profile
    if not tp or not tp.is_verified:
        return []
        
    util = get_capacity_utilization(db, current_user)
    remaining_safe = util["available_capacity"]
    
    if remaining_safe <= 0:
        return []
        
    # Find PENDING deliveries that fit in remaining capacity, eager load order and listing
    from app.models.transporter_bid import TransporterBid
    bidded_delivery_ids_query = db.query(TransporterBid.delivery_id).filter(
        TransporterBid.transporter_id == tp.id,
        TransporterBid.status.in_(["PENDING", "ACCEPTED"])
    )
    
    query = _eager_load_deliveries(db.query(Delivery)).join(Order).filter(
        Delivery.status == DeliveryStatus.PENDING,
        Order.quantity <= remaining_safe,
        Delivery.dispatch_stage.in_([DispatchStage.AUTO_ASSIGN, DispatchStage.BROADCAST, DispatchStage.BIDDING]),
        Delivery.id.notin_(bidded_delivery_ids_query)
    )
    
    potential_jobs = query.offset(skip).limit(limit).all()
    suggested = []
    
    from app.services.matching_service import haversine_distance
    
    # Current active stops for route proximity check, eager load order and listing
    active_jobs = db.query(Delivery).options(
        joinedload(Delivery.order).joinedload(Order.listing).joinedload(Listing.category)
    ).filter(
        Delivery.transporter_id == tp.id,
        Delivery.status.notin_([DeliveryStatus.DELIVERED, DeliveryStatus.CONFIRMED])
    ).all()
    
    for job in potential_jobs:
        # Skip if already excluded
        if job.excluded_transporters and str(tp.id) in [str(x) for x in job.excluded_transporters]:
            continue
            
        # AI Scoring: Proximity & Route Similarity
        similarity_score = 0
        min_dist = float('inf')
        
        # If no active jobs, use transporter's current location
        if not active_jobs:
            min_dist = haversine_distance(tp.current_location_lat, tp.current_location_lng, job.pickup_lat, job.pickup_lng)
        else:
            # Check proximity to any active pickup or dropoff point
            for active in active_jobs:
                d_p = haversine_distance(active.pickup_lat, active.pickup_lng, job.pickup_lat, job.pickup_lng)
                d_d = haversine_distance(active.dropoff_lat, active.dropoff_lng, job.pickup_lat, job.pickup_lng)
                min_dist = min(min_dist, d_p, d_d)
        
        # Category Compatibility Check (e.g. Prevent Food + Chemicals)
        is_compatible = True
        job_listing = job.order.listing if job.order else None
        if job_listing and active_jobs:
            job_cat = job_listing.category.slug if job_listing.category else "other"
            for active in active_jobs:
                active_listing = active.order.listing if active.order else None
                if active_listing and active_listing.category:
                    active_cat = active_listing.category.slug
                    # Simple incompatibility matrix: Chemicals cannot be mixed with edible items
                    incompatible_slugs = ["chemicals", "fertilizers", "pesticides"]
                    edible_slugs = ["food", "grains", "vegetables", "fruits", "seeds"]
                    
                    if (job_cat in incompatible_slugs and active_cat in edible_slugs) or \
                       (job_cat in edible_slugs and active_cat in incompatible_slugs):
                        is_compatible = False
                        break
                if not is_compatible: break

        # Only suggest if within 50km and compatible
        if min_dist <= 50 and is_compatible:
            similarity_score = max(0, 100 - (min_dist * 2)) # 100% if 0km, 0% if 50km
            
            job_resp = _build_delivery_response(job, db)
            job_resp["route_similarity"] = round(similarity_score, 1)
            job_resp["extra_earnings"] = job_resp.get("estimated_price", 0)
            job_resp["added_distance_km"] = round(min_dist, 1)
            
            suggested.append(job_resp)
            
    # Sort by similarity score
    suggested.sort(key=lambda x: x["route_similarity"], reverse=True)
    return suggested[:5]


@router.post("/upload-document")
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """Upload a document (e.g., delivery proof) for logistics."""
    from app.services.storage_service import storage_service
    url = storage_service.upload_file(file, folder="delivery_proofs")
    return {"url": url}

@router.post("/verify-face")
async def verify_face(
    photo: UploadFile = File(..., description="Uploaded reference photo"),
    selfie: UploadFile = File(..., description="Live camera selfie"),
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """Compare two face images for the transporter."""
    if current_user.transporter_profile and current_user.transporter_profile.is_verified:
        raise HTTPException(
            status_code=400,
            detail="Face verification already completed and verified."
        )

    photo_bytes = await photo.read()
    selfie_bytes = await selfie.read()
    return await transporter_service.verify_face(
        db,
        current_user.id,
        photo_bytes,
        selfie_bytes,
        photo_filename=photo.filename or "photo.jpg",
        selfie_filename=selfie.filename or "selfie.jpg",
    )
    


# ========================================================================
#  DELIVERY RESPONSE BUILDER
# ========================================================================

def _build_delivery_response(delivery: Delivery, db: Session) -> dict:
    """Build enriched delivery dict with nested order/listing/seller/buyer data."""
    # Fetch Transporter Profile
    transporter = None
    transporter_name = "Assigned Transporter"
    transporter_mobile = None
    transporter_photo = None
    vehicle_number = "N/A"
    vehicle_type = "Truck"

    if delivery.transporter_id:
        transporter = getattr(delivery, 'transporter', None)
        if transporter:
            transporter_name = transporter.business_name or f"{transporter.first_name} {transporter.last_name}"
            transporter_mobile = transporter.user.mobile_number if transporter.user else None
            transporter_photo = transporter.face_photo_url
            vehicle_number = transporter.vehicle_number
            vehicle_type = transporter.vehicle_type.value if hasattr(transporter.vehicle_type, 'value') else str(transporter.vehicle_type)

    base = {
        "id": delivery.id,
        "order_id": delivery.order_id,
        "transporter_id": delivery.transporter_id,
        "status": delivery.status,
        "dispatch_stage": delivery.dispatch_stage,
        "stage_expires_at": delivery.stage_expires_at,
        "candidate_transporters": delivery.candidate_transporters or [],
        "delivery_proof_url": delivery.delivery_proof_url,
        "remarks": getattr(delivery, 'remarks', None),
        "otp_at_delivery": delivery.otp_at_delivery,
        "actual_pickup_time": delivery.actual_pickup_time,
        "actual_delivery_time": delivery.actual_delivery_time,
        "created_at": delivery.created_at,
        "updated_at": delivery.updated_at,
        # Geolocation (Resolved for display if missing)
        "pickup_lat": getattr(delivery, 'pickup_lat', None),
        "pickup_lng": getattr(delivery, 'pickup_lng', None),
        "dropoff_lat": getattr(delivery, 'dropoff_lat', None),
        "dropoff_lng": getattr(delivery, 'dropoff_lng', None),
        "last_transporter_lat": getattr(delivery, 'last_transporter_lat', None),
        "last_transporter_lng": getattr(delivery, 'last_transporter_lng', None),
        # Transporter Details
        "transporter_name": transporter_name,
        "transporter_mobile": transporter_mobile,
        "transporter_photo_url": transporter_photo,
        "transporter_vehicle_number": vehicle_number,
        "transporter_vehicle_type": vehicle_type,
        "transporter": {
            "id": transporter.id if transporter else None,
            "name": transporter_name,
            "mobile": transporter_mobile,
            "photo_url": transporter_photo,
            "vehicle_number": vehicle_number,
            "vehicle_type": vehicle_type,
            "kyc_verified": transporter.is_verified if transporter else False,
            "business_name": transporter.business_name if transporter else None
        } if transporter else None,
        # Pricing
        "estimated_price": getattr(delivery, 'estimated_price', None),
        "winning_bid_id": getattr(delivery, 'winning_bid_id', None),
        "order_details": None,
    }

    # Join order
    order = getattr(delivery, 'order', None)
    if order:
        listing = getattr(order, 'listing', None)
        
        product_name = "Agri Goods"
        listing_title = None
        seller_name = "Farmer"
        seller_mobile = None
        pickup_address = "N/A"
        dropoff_address = "N/A"
        
        if listing:
            listing_title = listing.title
            if listing.product:
                product_name = listing.product.name
            elif hasattr(listing, "custom_product_name"):
                product_name = listing.custom_product_name
            if listing.seller:
                seller_name = getattr(listing.seller, 'computed_full_name', None) or listing.seller.full_name
                seller_mobile = getattr(listing.seller, 'mobile_number', None)
            
            # Priority 1: New Unified Address model
            if getattr(listing, 'pickup_address_id', None) and listing.pickup_address:
                addr = listing.pickup_address
                parts = []
                if addr.metadata_:
                    if addr.metadata_.get("house_no"): parts.append(addr.metadata_["house_no"])
                    if addr.metadata_.get("street"): parts.append(addr.metadata_["street"])
                    if addr.metadata_.get("area"): parts.append(addr.metadata_["area"])
                    if addr.metadata_.get("city"): parts.append(addr.metadata_["city"])
                parts.extend([addr.district, addr.state])
                if addr.pincode: parts.append(f"- {addr.pincode}")
                pickup_address = ", ".join(filter(None, parts))
                if not base["pickup_lat"]: base["pickup_lat"] = addr.latitude
                if not base["pickup_lng"]: base["pickup_lng"] = addr.longitude
            else:
                # Combine regional info for pickup address (Priority: listing pickup fields)
                pickup_parts = []
                if getattr(listing, 'pickup_village', None): pickup_parts.append(listing.pickup_village)
                if getattr(listing, 'pickup_district', None): pickup_parts.append(listing.pickup_district)
                elif getattr(listing, 'district', None): pickup_parts.append(listing.district)
                if getattr(listing, 'pickup_state', None): pickup_parts.append(listing.pickup_state)
                elif getattr(listing, 'state', None): pickup_parts.append(listing.state)
                if getattr(listing, 'pickup_pincode', None): pickup_parts.append(str(listing.pickup_pincode))
                
                pickup_address = ", ".join(pickup_parts)

        buyer_name = "Buyer"
        buyer_mobile = None
        dropoff_address = "N/A"
        if order.buyer:
            buyer_profile = order.buyer.buyer_profile
            buyer_name = getattr(order, 'delivery_name', None) or getattr(order.buyer, 'computed_full_name', None) or order.buyer.full_name
            buyer_mobile = getattr(order, 'delivery_mobile', None) or getattr(order.buyer, 'mobile_number', None)
            
            # Priority 1: New Unified Address model
            if getattr(order, 'delivery_address_id', None) and order.delivery_address_rel:
                addr = order.delivery_address_rel
                parts = []
                if addr.metadata_:
                    if addr.metadata_.get("house_no"): parts.append(addr.metadata_["house_no"])
                    if addr.metadata_.get("street"): parts.append(addr.metadata_["street"])
                    if addr.metadata_.get("area"): parts.append(addr.metadata_["area"])
                    if addr.metadata_.get("city"): parts.append(addr.metadata_["city"])
                parts.extend([addr.district, addr.state])
                if addr.pincode: parts.append(f"- {addr.pincode}")
                dropoff_address = ", ".join(filter(None, parts))
                if not base["dropoff_lat"]: base["dropoff_lat"] = addr.latitude
                if not base["dropoff_lng"]: base["dropoff_lng"] = addr.longitude
            else:
                # Construct dropoff address from order snapshot first
                order_addr_parts = []
                if getattr(order, 'delivery_address', None): order_addr_parts.append(order.delivery_address)
                if getattr(order, 'delivery_village', None): order_addr_parts.append(order.delivery_village)
                if getattr(order, 'delivery_district', None): order_addr_parts.append(order.delivery_district)
                if getattr(order, 'delivery_state', None): order_addr_parts.append(order.delivery_state)
                if getattr(order, 'delivery_pincode', None): order_addr_parts.append(str(order.delivery_pincode))
                
                if order_addr_parts:
                    dropoff_address = ", ".join(order_addr_parts)
                elif buyer_profile:
                    user_meta = buyer_profile.user.address_metadata if buyer_profile.user and buyer_profile.user.address_metadata else {}
                    addr_parts = [
                        user_meta.get("village"), 
                        user_meta.get("city"), 
                        buyer_profile.district, 
                        buyer_profile.state
                    ]
                    dropoff_address = ", ".join([p for p in addr_parts if p])

        weight_per_unit = getattr(listing, 'weight_in_kg', 1.0) or 1.0
        total_weight_kg = float(order.quantity) * float(weight_per_unit) if order.quantity else None

        base["order_details"] = {
            "id": order.id,
            "quantity": total_weight_kg,
            "total_price": float(order.total_price) if order.total_price else None,
            "total_amount": float(order.total_amount) if order.total_amount else None,
            "delivery_fee": float(order.delivery_fee) if order.delivery_fee else 0.0,
            "status": order.status,
            "product_name": product_name,
            "listing_title": listing_title,
            "seller_name": seller_name,
            "seller_mobile": seller_mobile,
            "buyer_name": buyer_name,
            "buyer_mobile": buyer_mobile,
            "pickup_address": pickup_address,
            "dropoff_address": dropoff_address,
        }
        
        # Resolve missing product name for root
        base["product_name"] = product_name
        base["seller_name"] = seller_name
        base["seller_mobile"] = seller_mobile
        base["buyer_name"] = buyer_name
        base["buyer_mobile"] = buyer_mobile

        # [NEW] Resolve missing coordinates for display using pincodes/hubs
        from app.utils.geo_fallbacks import PINCODE_COORDINATES, DISTRICT_CENTERS
        
        # Resolve Pickup
        if not base["pickup_lat"] or base["pickup_lat"] == 0.0:
            if listing:
                # Try Pincode
                pincode = getattr(listing, 'pickup_pincode', None)
                if pincode:
                    fb_lat, fb_lng = PINCODE_COORDINATES.get(str(pincode).strip(), (None, None))
                    if fb_lat:
                        base["pickup_lat"], base["pickup_lng"] = fb_lat, fb_lng
                
                # Try District
                if (not base["pickup_lat"] or base["pickup_lat"] == 0.0) and listing.district:
                    fb_lat, fb_lng = DISTRICT_CENTERS.get(listing.district.upper().strip(), (None, None))
                    if fb_lat:
                        base["pickup_lat"], base["pickup_lng"] = fb_lat, fb_lng

        # Resolve Dropoff (Proactive override for wrong fallbacks)
        import re
        addr_pincode = None
        addr_district = None
        if hasattr(order, 'delivery_address') and order.delivery_address:
            pincode_match = re.search(r'\b\d{6}\b', order.delivery_address)
            if pincode_match:
                addr_pincode = pincode_match.group()
            
            addr_upper = order.delivery_address.upper()
            for district in DISTRICT_CENTERS.keys():
                if district in addr_upper:
                    addr_district = district
                    break
        
        # Determine if we should override
        should_override_dropoff = False
        if not base["dropoff_lat"] or base["dropoff_lat"] == 0.0:
            should_override_dropoff = True
        elif addr_district:
            # Check if current coordinate is far from the address district hub
            hub_lat, hub_lng = DISTRICT_CENTERS[addr_district]
            dist = abs(base["dropoff_lat"] - hub_lat) + abs(base["dropoff_lng"] - hub_lng)
            if dist > 0.5: # More than ~50km away from where address says
                should_override_dropoff = True
        
        if should_override_dropoff:
            # 1. Try Extracted Pincode
            if addr_pincode:
                fb_lat, fb_lng = PINCODE_COORDINATES.get(addr_pincode, (None, None))
                if fb_lat:
                    base["dropoff_lat"], base["dropoff_lng"] = fb_lat, fb_lng
            
            # 2. Try Extracted District
            if (not base["dropoff_lat"] or base["dropoff_lat"] == 0.0) and addr_district:
                base["dropoff_lat"], base["dropoff_lng"] = DISTRICT_CENTERS[addr_district]
            
            # 3. Fallback to Buyer Profile
            if (not base["dropoff_lat"] or base["dropoff_lat"] == 0.0) and order.buyer and order.buyer.buyer_profile:
                bp = order.buyer.buyer_profile
                # Try Profile Pincode
                if bp.pincode:
                    fb_lat, fb_lng = PINCODE_COORDINATES.get(str(bp.pincode).strip(), (None, None))
                    if fb_lat:
                        base["dropoff_lat"], base["dropoff_lng"] = fb_lat, fb_lng
                
                # Try Profile District
                if (not base["dropoff_lat"] or base["dropoff_lat"] == 0.0) and bp.district:
                    fb_lat, fb_lng = DISTRICT_CENTERS.get(bp.district.upper().strip(), (None, None))
                    if fb_lat:
                        base["dropoff_lat"], base["dropoff_lng"] = fb_lat, fb_lng

    return base



# ========================================================================
#  DELIVERY & DISPATCH ENDPOINTS
# ========================================================================

@router.get("/my-shipments", response_model=List[DeliveryResponse])
def get_my_shipments(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Retrieve all shipments where current user is the sender (farmer) or recipient (buyer)."""
    from sqlalchemy import or_
    
    # Single query with eager loading instead of two separate queries + N+1 lazy loads
    all_deliveries = _eager_load_deliveries(
        db.query(Delivery).join(Order).outerjoin(Listing, Order.listing_id == Listing.id).filter(
            or_(
                Listing.seller_user_id == current_user.id,
                Order.buyer_id == current_user.id
            )
        )
    ).order_by(Delivery.created_at.desc()).offset(skip).limit(limit).all()
    
    return [_build_delivery_response(d, db) for d in all_deliveries]

@router.get("/jobs", response_model=List[DeliveryResponse])
def get_jobs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user),
    status: Optional[DeliveryStatus] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None
):
    if not current_user.transporter_profile or not current_user.transporter_profile.is_verified:
        return []
    
    query = _eager_load_deliveries(
        db.query(Delivery).join(Order).filter(
            Delivery.transporter_id == current_user.transporter_profile.id,
            # Include AWAITING_SELLER_CONFIRMATION and PENDING so freshly-accepted jobs appear in history immediately
            Order.status.in_([
                "PENDING", "AWAITING_SELLER_CONFIRMATION", "ACCEPTED", "PAID",
                "PACKED", "SHIPPED", "ARRIVED", "DELIVERED"
            ]),
            # Only show jobs the transporter has explicitly accepted (ASSIGNED stage or beyond).
            # AUTO_ASSIGN / BROADCAST / BIDDING deliveries that haven't been accepted yet belong in Available Jobs.
            Delivery.dispatch_stage.in_([
                DispatchStage.ASSIGNED,
                DispatchStage.EXPIRED, DispatchStage.CANCELLED
            ])
        )
    )
    if status:
        query = query.filter(Delivery.status == status)
    
    deliveries = query.order_by(Delivery.created_at.desc()).offset(skip).limit(limit).all()
    
    response = [_build_delivery_response(d, db) for d in deliveries]
    
    # Sort by distance if GPS provided
    if lat and lng:
        from app.services.matching_service import haversine_distance
        for r in response:
            r["distance_km"] = haversine_distance(lat, lng, r.get("pickup_lat"), r.get("pickup_lng"))
        response.sort(key=lambda x: x.get("distance_km", float('inf')))
        
    return response

@router.patch("/delivery/{delivery_id}", response_model=DeliveryResponse)
def update_delivery_status(
    delivery_id: UUID,
    *,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user),
    update_in: DeliveryStatusUpdate
):
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    if not current_user.transporter_profile:
        raise HTTPException(status_code=403, detail="Only transporters can update delivery status")

    if delivery.transporter_id != current_user.transporter_profile.id:
        raise HTTPException(status_code=403, detail="Not authorized for this delivery")

    valid_transitions = {
        DeliveryStatus.PENDING: [DeliveryStatus.TRANSPORTER_ASSIGNED],
        DeliveryStatus.TRANSPORTER_ASSIGNED: [DeliveryStatus.GOING_TO_PICKUP],
        DeliveryStatus.GOING_TO_PICKUP: [DeliveryStatus.ARRIVED_AT_PICKUP],
        DeliveryStatus.ARRIVED_AT_PICKUP: [DeliveryStatus.PICKUP_COMPLETED, DeliveryStatus.PICKED_UP],
        DeliveryStatus.PICKUP_COMPLETED: [DeliveryStatus.OUT_FOR_DELIVERY, DeliveryStatus.IN_TRANSIT],
        DeliveryStatus.PICKED_UP: [DeliveryStatus.OUT_FOR_DELIVERY, DeliveryStatus.IN_TRANSIT],
        DeliveryStatus.OUT_FOR_DELIVERY: [DeliveryStatus.DELIVERED],
        DeliveryStatus.IN_TRANSIT: [DeliveryStatus.DELIVERED],
        DeliveryStatus.DELIVERED: [DeliveryStatus.CONFIRMED],
    }
    allowed = valid_transitions.get(delivery.status, [])
    if update_in.status not in allowed:
        raise HTTPException(
            status_code=400, 
            detail=f"Cannot transition from {delivery.status} to {update_in.status}. Allowed: {[s.value for s in allowed]}"
        )

    if update_in.remarks:
        delivery.remarks = update_in.remarks

    if update_in.status == DeliveryStatus.PICKUP_COMPLETED:
        delivery.actual_pickup_time = datetime.now(timezone.utc)
    elif update_in.status == DeliveryStatus.DELIVERED:
        # if not update_in.delivery_proof_url:
        #     raise HTTPException(status_code=400, detail="Delivery proof is required to mark as delivered")
        delivery.actual_delivery_time = datetime.now(timezone.utc)
        if update_in.delivery_proof_url:
            delivery.delivery_proof_url = update_in.delivery_proof_url
        
        from app.services.scheduler_service import scheduler_service
        from app.models.setting import AppSetting
        auto_confirm_hours = int(db.query(AppSetting).filter(AppSetting.key == "auto_confirm_delivery_hours").first().value or 48)
        scheduler_service.schedule_delivery_auto_confirm(delivery.id, delivery.actual_delivery_time + timedelta(hours=auto_confirm_hours))
        
        # Update transporter stats on successful delivery
        if delivery.transporter_id:
            transporter = db.query(TransporterProfile).filter(TransporterProfile.user_id == delivery.transporter_id).first()
            if transporter:
                transporter.total_completed_trips = (transporter.total_completed_trips or 0) + 1
                if transporter.total_completed_trips >= 50:
                    transporter.is_veteran = True
                db.add(transporter)
                
                # ── TRIGGER TRUST SCORE HOOKS ──
                try:
                    from app.services.credit_score_service import credit_score_service
                    tp_user_id = transporter.user_id
                    # 1. Completed Mission (+2)
                    credit_score_service.adjust_score(db, tp_user_id, "TRUST_SCORE_TRANSPORTER_COMPLETED", "Completed Mission", 2, str(delivery.id))
                    # 2. On-Time vs Delayed Delivery
                    if delivery.estimated_eta:
                        now_utc = datetime.now(timezone.utc)
                        if now_utc <= delivery.estimated_eta:
                            credit_score_service.adjust_score(db, tp_user_id, "TRUST_SCORE_TRANSPORTER_ONTIME", "On-Time Delivery", 5, str(delivery.id))
                        else:
                            delay_hours = (now_utc - delivery.estimated_eta).total_seconds() / 3600
                            if delay_hours > 2:
                                credit_score_service.adjust_score(db, tp_user_id, "TRUST_SCORE_TRANSPORTER_DELAY", "Unjustified Delay", -10, str(delivery.id))
                except Exception as e:
                    print(f"ERROR: Trust score update failed for transporter {delivery.transporter_id}: {e}")

        # Sync Order Status to DELIVERED *before* calling credit_wallet
        try:
            order = db.query(Order).filter(Order.id == delivery.order_id).first()
            if order:
                order.status = "DELIVERED"
                db.add(order)
                db.commit()
                print(f"DEBUG: Synced order status to DELIVERED for Order {order.id}")
        except Exception as e:
            print(f"ERROR: Failed to sync order status to DELIVERED: {e}")

        # ── TRIGGER AUTOMATED SETTLEMENT ──
        try:
            from app.services.wallet_service import wallet_service
            print(f"DEBUG: Triggering settlement for Order {delivery.order_id}")
            wallet_service.credit_wallet(db, delivery.order_id)
        except Exception as e:
            print(f"ERROR: Automated settlement failed for delivery {delivery.id}: {e}")

    delivery.status = update_in.status
    
    # [NEW] Auto-Accept/Assign: If transporter updates status manually (e.g. from Manage modal)
    # while job is still in soft-lock/broadcast stages, finalize the assignment.
    if delivery.dispatch_stage in [DispatchStage.AUTO_ASSIGN, DispatchStage.BROADCAST]:
        print(f"DEBUG: Status update triggered Auto-Accept for delivery {delivery.id}. Stage: {delivery.dispatch_stage} -> ASSIGNED")
        delivery.dispatch_stage = DispatchStage.ASSIGNED
        delivery.stage_expires_at = None

    db.add(delivery)
    db.commit()
    db.refresh(delivery)

    # Emit Notifications and Sync Order Status
    try:
        order = db.query(Order).filter(Order.id == delivery.order_id).first()
        if order:
            # Sync Order Status
            if update_in.status in [DeliveryStatus.PICKUP_COMPLETED, DeliveryStatus.PICKED_UP, DeliveryStatus.OUT_FOR_DELIVERY]:
                order.status = "SHIPPED"
            elif update_in.status == DeliveryStatus.DELIVERED:
                order.status = "DELIVERED"
            db.add(order)
            db.commit()



            listing = db.query(Listing).filter(Listing.id == order.listing_id).first()
            
            # Message templates
            status_msgs = {
                DeliveryStatus.PICKUP_COMPLETED: f"📦 Order #{str(order.id)[:8]} has been picked up.",
                DeliveryStatus.OUT_FOR_DELIVERY: f"🛣️ Your order #{str(order.id)[:8]} is now out for delivery.",
                DeliveryStatus.DELIVERED: f"✅ Your order #{str(order.id)[:8]} has been delivered! Please confirm receipt.",
            }
            
            msg = status_msgs.get(update_in.status)
            if msg:
                # Notify Seller
                if listing:
                    notification_service.emit_notification(
                        db, listing.seller_user_id, msg, "DELIVERY_UPDATE", f"/orders/{order.id}"
                    )
                # Notify Buyer
                notification_service.emit_notification(
                    db, order.buyer_id, msg, "DELIVERY_UPDATE", f"/orders/{order.id}"
                )
    except Exception as e:
        print(f"Status update notification failed: {e}")

    return _build_delivery_response(delivery, db)


@router.post("/order/{order_id}/dispatch", response_model=DeliveryResponse)
def trigger_dispatch(
    order_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Trigger the hybrid dispatch process for an order."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    delivery = db.query(Delivery).filter(Delivery.order_id == order_id).first()
    if not delivery:
        # Create delivery with pickup/dropoff from listing
        listing = db.query(Listing).filter(Listing.id == order.listing_id).first()
        
        pickup_lat = None
        pickup_lng = None
        if listing:
            pickup_lat = getattr(listing, 'pickup_lat', None)
            pickup_lng = getattr(listing, 'pickup_lng', None)
            # Fallback to seller's profile location
            if not pickup_lat and listing.seller:
                profile = getattr(listing.seller, 'farmer_profile', None) or getattr(listing.seller, 'seller_profile', None)
                if profile:
                    pickup_lat = getattr(profile, 'latitude', None) or (getattr(profile, 'current_location_lat', None) if hasattr(profile, 'current_location_lat') else None)
                    pickup_lng = getattr(profile, 'longitude', None) or (getattr(profile, 'current_location_lng', None) if hasattr(profile, 'current_location_lng') else None)
        
        delivery = Delivery(
            order_id=order_id, 
            status=DeliveryStatus.PENDING,
            pickup_lat=pickup_lat,
            pickup_lng=pickup_lng,
            dropoff_lat=float(order.delivery_latitude) if order.delivery_latitude else None,
            dropoff_lng=float(order.delivery_longitude) if order.delivery_longitude else None,
        )
        db.add(delivery)
        db.commit()
        db.refresh(delivery)
    
    # Start the matching process
    matching_service.start_dispatch(db, delivery)
    
    return _build_delivery_response(delivery, db)


@router.post("/delivery/{delivery_id}/accept", response_model=DeliveryResponse)
def accept_delivery(
    delivery_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(get_current_kyc_verified_transporter)
):
    """Transporter accepts a pending delivery invitation (Stage 1 or Stage 2)."""
    if not current_user.transporter_profile:
        raise HTTPException(status_code=403, detail="Only transporters can accept jobs")
        
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).with_for_update().first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
        
    if delivery.dispatch_stage not in [DispatchStage.AUTO_ASSIGN, DispatchStage.BROADCAST, DispatchStage.BIDDING]:
        raise HTTPException(status_code=400, detail="This job is no longer available for acceptance")
        
    tp_id = current_user.transporter_profile.id

    # Check if transporter is excluded from this job
    if str(tp_id) in [str(x) for x in (delivery.excluded_transporters or [])]:
        raise HTTPException(status_code=403, detail="You have been excluded from this job")

    # If Auto-Assign stage, must be the primary or a candidate
    if delivery.dispatch_stage == DispatchStage.AUTO_ASSIGN:
        is_primary = str(delivery.transporter_id) == str(tp_id)
        is_candidate = str(tp_id) in [str(x) for x in (delivery.candidate_transporters or [])]
        if not (is_primary or is_candidate):
            raise HTTPException(status_code=403, detail="You are not a priority candidate for this job")

    # BROADCAST and BIDDING stage: any non-excluded KYC-verified transporter can accept (open market)
    # No extra checks needed — exclusion check above already filters bad actors

    # Check if someone else already hard-locked it
    if delivery.dispatch_stage == DispatchStage.ASSIGNED:
        if str(delivery.transporter_id) != str(tp_id):
            raise HTTPException(status_code=403, detail="This job has already been claimed by another transporter")
    
    # Check expiration
    if delivery.stage_expires_at:
        expires_at = delivery.stage_expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires_at:
            raise HTTPException(status_code=400, detail="Assignment window has expired")

    # Successfully accepted — HARD LOCK
    print(f"DEBUG: Transporter {tp_id} accepting delivery {delivery.id}. Current Stage: {delivery.dispatch_stage}")

    delivery.transporter_id = tp_id
    delivery.dispatch_stage = DispatchStage.ASSIGNED
    delivery.status = DeliveryStatus.TRANSPORTER_ASSIGNED
    delivery.stage_expires_at = None
    
    # Set initial transporter location for tracking
    delivery.last_transporter_lat = current_user.transporter_profile.current_location_lat
    delivery.last_transporter_lng = current_user.transporter_profile.current_location_lng
    
    db.add(delivery)
    
    print(f"DEBUG: Delivery {delivery.id} successfully accepted and locked to transporter {tp_id}")
    
    db.commit()
    db.refresh(delivery)
    print(f"DEBUG: Delivery {delivery.id} successfully accepted and locked to transporter {tp_id}")
    
    # Notify Farmer/Seller
    try:
        order = db.query(Order).filter(Order.id == delivery.order_id).first()
        if order:
            listing = db.query(Listing).filter(Listing.id == order.listing_id).first()
            if listing:
                notification_service.emit_notification(
                    db, 
                    listing.seller_user_id, 
                    f"✅ Transporter {current_user.full_name} has accepted your delivery!",
                    "DELIVERY_ACCEPTED",
                    f"/orders/{delivery.order_id}"
                )
    except Exception as e:
        print(f"Accept notification failed: {e}")
    
    return _build_delivery_response(delivery, db)


@router.post("/delivery/{delivery_id}/reject")
def reject_delivery(
    delivery_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(get_current_kyc_verified_transporter)
):
    """Transporter rejects a pending delivery invitation."""
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
        
    if not current_user.transporter_profile:
        raise HTTPException(status_code=403, detail="Only transporters can reject jobs")

    tp_id = current_user.transporter_profile.id
    
    # Authorize if they are the primary assignee, a candidate, or if it's open (no specific assignee)
    is_primary = str(delivery.transporter_id) == str(tp_id)
    is_candidate = str(tp_id) in [str(x) for x in (delivery.candidate_transporters or [])]
    
    if delivery.transporter_id and not (is_primary or is_candidate):
        raise HTTPException(status_code=403, detail="Not authorized for this job")

    # Check if this is an ABANDONMENT (they already accepted it and now rejecting)
    is_abandonment = False
    if str(delivery.transporter_id) == str(tp_id) and delivery.status != DeliveryStatus.PENDING:
        is_abandonment = True
        delivery.transporter_id = None
        delivery.status = DeliveryStatus.PENDING
        delivery.dispatch_stage = DispatchStage.BROADCAST

    # Add to excluded
    excluded = list(delivery.excluded_transporters or [])
    excluded.append(str(tp_id))
    delivery.excluded_transporters = list(set(excluded))
    db.add(delivery)
    
    # ── TRIGGER TRUST SCORE HOOKS ──
    if is_abandonment:
        try:
            from app.services.credit_score_service import credit_score_service
            import asyncio
            try:
                loop = asyncio.get_running_loop()
            except RuntimeError:
                loop = None
            if loop:
                loop.create_task(credit_score_service.adjust_score(db, current_user.id, "TRUST_SCORE_TRANSPORTER_ABANDON", "Mission Abandoned", -20, str(delivery.id)))
        except Exception as e:
            print(f"ERROR: Trust score update failed for transporter abandonment {current_user.transporter_profile.id}: {e}")

    # ── ESCALATION LOGIC ──
    # ONLY trigger an immediate escalation if the PRIMARY candidate explicitly rejects the job.
    # In BROADCAST mode, many users see it—one person rejecting should not ruin it for everyone else!
    if is_primary and delivery.dispatch_stage == DispatchStage.AUTO_ASSIGN:
        matching_service.handle_timeout(db, str(delivery.id))
    
    # Update transporter's acceptance rate
    transporter = current_user.transporter_profile
    total_offers = (transporter.total_completed_trips or 0) + len(excluded)
    if total_offers > 0:
        transporter.acceptance_rate = max(0, transporter.acceptance_rate - 1.0)
        db.add(transporter)
    
    db.commit()
    
    return {"status": "success", "message": "Job rejected"}


@router.get("/available-jobs", response_model=List[DeliveryResponse])
def get_available_jobs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user),
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: float = 50.0
):
    """List jobs available in BROADCAST or BIDDING stages. Admins see all."""
    is_admin = "admin" in current_user.roles or "superadmin" in current_user.roles
    
    if not is_admin and (not current_user.transporter_profile or not current_user.transporter_profile.is_verified):
        return []
        
    if not is_admin and current_user.transporter_profile:
        tp = current_user.transporter_profile
        if tp.service_radius_km and tp.service_radius_km > 0:
            radius_km = float(tp.service_radius_km)
            
    from datetime import datetime, timezone, timedelta
    yesterday = datetime.now(timezone.utc) - timedelta(hours=24)
        
    locked_delivery_ids = [
        r[0] for r in db.query(TransporterBid.delivery_id).filter(TransporterBid.status == "AWAITING_PAYMENT").all()
    ]
        
    query = db.query(Delivery).join(Order).filter(
        Delivery.dispatch_stage.in_([
            DispatchStage.AUTO_ASSIGN, 
            DispatchStage.BROADCAST, 
            DispatchStage.BIDDING,
            DispatchStage.EXPIRED,
            DispatchStage.CANCELLED
        ]),
        Delivery.status == DeliveryStatus.PENDING,
        Order.status.in_(["PENDING", "ACCEPTED", "PAID", "PACKED"]),
        Delivery.created_at >= yesterday
    )
    
    # Calculate bounding box to filter deliveries by SQL before loading into Python
    t = current_user.transporter_profile
    search_lat = lat or (t.current_location_lat if t else None) or (getattr(t, 'hub_lat', None) if t else None)
    search_lng = lng or (t.current_location_lng if t else None) or (getattr(t, 'hub_lng', None) if t else None)
    
    # Use their configured service radius if available, otherwise fallback to parameter
    actual_radius = float(t.service_radius_km) if t and getattr(t, 'service_radius_km', None) else radius_km
    
    if search_lat and search_lng:
        import math
        lat_diff = actual_radius / 111.0
        # Prevent division by zero at poles, though unlikely in normal use
        cos_val = math.cos(math.radians(search_lat))
        cos_val = cos_val if cos_val != 0 else 1.0
        lng_diff = actual_radius / (111.0 * cos_val)
        
        query = query.filter(
            Delivery.pickup_lat.isnot(None),
            Delivery.pickup_lng.isnot(None),
            Delivery.pickup_lat.between(search_lat - lat_diff, search_lat + lat_diff),
            Delivery.pickup_lng.between(search_lng - lng_diff, search_lng + lng_diff)
        )
    
    if locked_delivery_ids:
        query = query.filter(~Delivery.id.in_(locked_delivery_ids))
        
    deliveries = _eager_load_deliveries(query).all()
    
    if is_admin:
        return [_build_delivery_response(d, db) for d in deliveries]
    
    # Filter for transporters:
    # 1. Broadast/Bidding: Must not be excluded
    # 2. Auto-Assign: Must be the primary OR a priority candidate
    available = []
    tp_id_str = str(current_user.transporter_profile.id)
    for d in deliveries:
        is_excluded = tp_id_str in [str(x) for x in (d.excluded_transporters or [])]
        if is_excluded:
            continue
            
        if d.dispatch_stage == DispatchStage.AUTO_ASSIGN:
            is_candidate = tp_id_str in [str(x) for x in (d.candidate_transporters or [])]
            if str(d.transporter_id) == tp_id_str or is_candidate:
                available.append(d)
        else:
            available.append(d)
    # Enforce Geospatial Filtering (Swiggy/Zomato style)
    from app.services.matching_service import haversine_distance
    
    final_available = []
    for d in available:
        res = _build_delivery_response(d, db)
        
        # Bypass distance check if they were explicitly chosen for AUTO_ASSIGN
        # Also bypass for EXPIRED/CANCELLED so they can still see the job history on the load board
        if not is_admin and d.dispatch_stage in [DispatchStage.AUTO_ASSIGN, DispatchStage.EXPIRED, DispatchStage.CANCELLED]:
            tp_id_str = str(current_user.transporter_profile.id)
            if str(d.transporter_id) == tp_id_str or tp_id_str in [str(x) for x in (d.candidate_transporters or [])]:
                final_available.append(res)
                continue
        
        # Calculate distance to pickup
        p_lat = res.get("pickup_lat")
        p_lng = res.get("pickup_lng")
        
        if lat and lng and p_lat and p_lng:
            dist = haversine_distance(lat, lng, p_lat, p_lng)
            
            # Check against profile location (hub/current) as a fallback for inaccurate browser geolocation
            dist_hub = float('inf')
            t = current_user.transporter_profile
            if t:
                t_lat = t.current_location_lat or getattr(t, 'hub_lat', None)
                t_lng = t.current_location_lng or getattr(t, 'hub_lng', None)
                if t_lat and t_lng:
                    dist_hub = haversine_distance(t_lat, t_lng, p_lat, p_lng)
            
            # Show job if it's within radius of EITHER their live browser location OR their profile location
            if dist <= actual_radius or dist_hub <= actual_radius:
                res["distance_km"] = round(min(dist, dist_hub), 1)
                final_available.append(res)
        else:
            # If no GPS provided by browser, try filtering by profile location
            t = current_user.transporter_profile
            if t and p_lat and p_lng:
                t_lat = t.current_location_lat or getattr(t, 'hub_lat', None)
                t_lng = t.current_location_lng or getattr(t, 'hub_lng', None)
                if t_lat and t_lng:
                    dist_hub = haversine_distance(t_lat, t_lng, p_lat, p_lng)
                    if dist_hub <= radius_km:
                        res["distance_km"] = round(dist_hub, 1)
                        final_available.append(res)
                        continue
            
            # If all else fails, just return it so it doesn't silently disappear
            final_available.append(res)
            
    # Sort by proximity
    if lat and lng:
        final_available.sort(key=lambda x: x.get("distance_km", float('inf')))
    
    return final_available[skip:skip + limit]


# ========================================================================
#  STAGE 3: BIDDING ENDPOINTS (Live Load Board)
# ========================================================================

@router.post("/delivery/{delivery_id}/bid", response_model=BidResponse)
def submit_bid(
    delivery_id: UUID,
    bid_in: BidSubmit,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(get_current_kyc_verified_transporter)
):
    """
    Submit a bid for a BIDDING-stage delivery.
    Transporters submit bids (e.g., Farmer offers Rs 500, Transporter bids Rs 450).
    """
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    
    if delivery.dispatch_stage != DispatchStage.BIDDING:
        raise HTTPException(status_code=400, detail="Bidding is only available for BIDDING-stage deliveries")
    
    # Check if transporter is excluded
    if not current_user.transporter_profile:
        raise HTTPException(status_code=403, detail="Only transporters can submit bids")

    tp_id = current_user.transporter_profile.id
    if str(tp_id) in [str(x) for x in (delivery.excluded_transporters or [])]:
        raise HTTPException(status_code=403, detail="You have been excluded from this job")
    # Enforce minimum bid amount (must be >= original estimated fee)
    order = db.query(Order).filter(Order.id == delivery.order_id).first()
    if order:
        original_fee = float(order.delivery_fee or 0)
        if float(bid_in.amount) < original_fee:
            raise HTTPException(
                status_code=400, 
                detail=f"Bid amount must be at least the original estimated fee (₹{original_fee})"
            )
            
    # Check for existing bid
    existing_bid = db.query(TransporterBid).filter(
        TransporterBid.delivery_id == delivery.id,
        TransporterBid.transporter_id == current_user.transporter_profile.id,
        TransporterBid.status == "PENDING"
    ).first()
    
    if existing_bid:
        # Update existing bid
        existing_bid.amount = bid_in.amount
        existing_bid.message = bid_in.message
        db.add(existing_bid)
        db.commit()
        db.refresh(existing_bid)
        return _build_bid_response(existing_bid, db)
    
    # Create new bid
    new_bid = TransporterBid(
        delivery_id=delivery.id,
        transporter_id=current_user.transporter_profile.id,
        amount=bid_in.amount,
        message=bid_in.message
    )
    db.add(new_bid)
    db.commit()
    db.refresh(new_bid)
    
    return _build_bid_response(new_bid, db)


@router.get("/delivery/{delivery_id}/bids", response_model=List[BidResponse])
def get_bids(
    delivery_id: UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """List all bids for a delivery (visible to all parties)."""
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    
    from sqlalchemy.orm import selectinload
    
    bids = db.query(TransporterBid).filter(
        TransporterBid.delivery_id == delivery_id
    ).options(
        selectinload(TransporterBid.transporter).selectinload(TransporterProfile.user)
    ).order_by(TransporterBid.amount.asc()).offset(skip).limit(limit).all()  # Lowest bid first
    
    return [_build_bid_response(b, db) for b in bids]


@router.post("/delivery/{delivery_id}/bid/{bid_id}/accept")
def accept_bid(
    delivery_id: UUID,
    bid_id: UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Accept a winning bid. Assigns the transporter and moves to ASSIGNED stage."""
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    
    if delivery.dispatch_stage != DispatchStage.BIDDING:
        raise HTTPException(status_code=400, detail="Delivery is not in bidding stage")
    
    order = db.query(Order).filter(Order.id == delivery.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    # STRICT BUYER-ONLY AUTHORIZATION
    if order.buyer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized: Only the buyer who paid for this delivery can select and accept bids.")

    bid = db.query(TransporterBid).filter(
        TransporterBid.id == bid_id,
        TransporterBid.delivery_id == delivery_id
    ).first()
    
    if not bid:
        raise HTTPException(status_code=404, detail="Bid not found")
        
    # Calculate price difference
    initial_fee = order.delivery_fee or Decimal("0.00")
    new_fee = Decimal(str(bid.amount))
    diff = new_fee - initial_fee
    
    is_dummy = not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET
    
    if diff > 0 and not is_dummy:
        # A higher bid is accepted -> Razorpay Payment order difference is required!
        razorpay_order_id = None
        if not is_dummy:
            try:
                client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
                rz_order = client.order.create({
                    "amount": int(diff * 100), 
                    "currency": "INR", 
                    "payment_capture": 1,
                    "notes": {
                        "delivery_id": str(delivery_id),
                        "bid_id": str(bid_id),
                        "type": "additional_delivery_charge"
                    }
                })
                razorpay_order_id = rz_order['id']
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"Razorpay order creation failed: {str(e)}")
        else:
            razorpay_order_id = f"dummy_diff_order_{datetime.now().timestamp()}"

        # Lock the delivery temporarily while awaiting payment
        bid.status = "AWAITING_PAYMENT"
        delivery.stage_expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)
        db.add(bid)
        db.add(delivery)
        db.commit()
        
        # Start background task to clear the lock if payment is not completed
        from app.services.scheduler_service import scheduler_service
        scheduler_service.schedule_dispatch_escalation(delivery.id, delivery.stage_expires_at)

        return {
            "status": "payment_required",
            "amount": float(diff),
            "razorpay_order_id": razorpay_order_id,
            "razorpay_key_id": settings.RAZORPAY_KEY_ID
        }

    # Bid is lower or equal -> Process immediately
    # Mark bid as winner
    bid.status = "ACCEPTED"
    bid.is_winner = True
    db.add(bid)
    
    # Reject all other bids
    other_bids = db.query(TransporterBid).filter(
        TransporterBid.delivery_id == delivery_id,
        TransporterBid.id != bid_id
    ).all()
    for ob in other_bids:
        ob.status = "REJECTED"
        db.add(ob)
    
    # Assign transporter to delivery
    delivery.transporter_id = bid.transporter_id
    delivery.dispatch_stage = DispatchStage.ASSIGNED
    delivery.status = DeliveryStatus.TRANSPORTER_ASSIGNED
    delivery.winning_bid_id = str(bid.id)
    delivery.estimated_price = bid.amount
    delivery.stage_expires_at = None
    db.add(delivery)
    
    # Sync Order pricing (delivery_fee and total_amount)
    order.delivery_fee = new_fee
    order.total_amount = order.total_price + order.delivery_fee
    db.add(order)
    
    # Credit the savings back to buyer's wallet if lower!
    if diff < 0:
        savings = abs(diff)
        buyer_profile = db.query(Buyer).filter(Buyer.user_id == order.buyer_id).first()
        if buyer_profile:
            buyer_wallet = wallet_service.get_buyer_wallet(db, buyer_profile.buyer_id)
            if not buyer_wallet:
                from app.models.wallet import BuyerWallet
                buyer_wallet = BuyerWallet(buyer_id=buyer_profile.buyer_id, balance=Decimal("0.00"), withdrawable=False)
                db.add(buyer_wallet)
                db.flush()
            
            buyer_wallet.balance += savings
            
            # Record credit wallet transaction
            from app.models.wallet import WalletTransaction, TransactionType, TransactionStatus
            savings_tx = WalletTransaction(
                buyer_wallet_id=buyer_wallet.id,
                amount=savings,
                type=TransactionType.CREDIT.value,
                status=TransactionStatus.SUCCESS.value,
                order_id=order.id,
                description=f"Refunded delivery savings for choosing lower transporter bid on Order #{str(order.id)[:8].upper()}"
            )
            db.add(savings_tx)
            print(f"DELIVERY: Refunded ₹{savings} savings to buyer {order.buyer_id} wallet.")
            
    # [FIX] Sync order status to SHIPPED upon bid acceptance
    if order.status in ["ACCEPTED", "PAID", "PACKED"]:
        order.status = "SHIPPED"
        db.add(order)
        
    db.commit()
    db.refresh(delivery)
    
    # Notify the winning transporter
    transporter = db.query(TransporterProfile).filter(TransporterProfile.user_id == bid.transporter_id).first()
    if transporter:
        try:
            notification_service.emit_notification(
                db,
                transporter.user_id,
                f"🎉 Your bid of ₹{bid.amount} was accepted! Proceed to pickup.",
                "BID_ACCEPTED",
                f"/transporter-dashboard?tab=jobs"
            )
        except Exception:
            pass
    
    return {
        "status": "success",
        "delivery": _build_delivery_response(delivery, db)
    }


@router.post("/delivery/{delivery_id}/bid/{bid_id}/verify-additional-payment")
def verify_additional_payment(
    delivery_id: UUID,
    bid_id: UUID,
    payment_data: dict,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Verify purchase payment for the extra delivery fee, then accept bid."""
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
        
    if delivery.dispatch_stage != DispatchStage.BIDDING:
        raise HTTPException(status_code=400, detail="Delivery is not in bidding stage")
        
    order = db.query(Order).filter(Order.id == delivery.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    # STRICT BUYER-ONLY AUTHORIZATION
    if order.buyer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized: Only the buyer who paid for this delivery can select and accept bids.")

    bid = db.query(TransporterBid).filter(
        TransporterBid.id == bid_id,
        TransporterBid.delivery_id == delivery_id
    ).first()
    
    if not bid:
        raise HTTPException(status_code=404, detail="Bid not found")
        
    # Verify signature
    is_dummy = not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET
    if not is_dummy:
        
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
                print(f"WARN: Logistics bid signature verification failed ({sig_err}), trying payment fetch fallback...")
                # Step 2: Fallback — fetch payment from Razorpay
                try:
                    payment_id = payment_data.get('razorpay_payment_id')
                    if payment_id:
                        payment = client.payment.fetch(payment_id)
                        if payment.get('status') in ('captured', 'authorized'):
                            expected_paise = int(bid.amount * 100)
                            actual_paise = payment.get('amount', 0)
                            if abs(actual_paise - expected_paise) <= 100:
                                sig_ok = True
                                print(f"INFO: Logistics bid payment {payment_id} verified via fetch fallback")
                except Exception as fetch_err:
                    print(f"ERROR: Logistics payment fetch fallback failed: {fetch_err}")

            if not sig_ok:
                raise HTTPException(status_code=400, detail="Payment verification failed. Signature could not be confirmed.")
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Payment verification failed: {str(e)}")


    # Mark bid as winner
    bid.status = "ACCEPTED"
    bid.is_winner = True
    db.add(bid)
    
    # Reject all other bids
    other_bids = db.query(TransporterBid).filter(
        TransporterBid.delivery_id == delivery_id,
        TransporterBid.id != bid_id
    ).all()
    for ob in other_bids:
        ob.status = "REJECTED"
        db.add(ob)
    
    # Assign transporter to delivery
    delivery.transporter_id = bid.transporter_id
    delivery.dispatch_stage = DispatchStage.ASSIGNED
    delivery.status = DeliveryStatus.TRANSPORTER_ASSIGNED
    delivery.winning_bid_id = str(bid.id)
    delivery.estimated_price = bid.amount
    delivery.stage_expires_at = None
    db.add(delivery)
    
    # Sync Order pricing (delivery_fee and total_amount)
    new_fee = Decimal(str(bid.amount))
    order.delivery_fee = new_fee
    order.total_amount = order.total_price + order.delivery_fee
    db.add(order)
    
    db.commit()
    db.refresh(delivery)
    
    # Notify the winning transporter
    transporter = db.query(TransporterProfile).filter(TransporterProfile.user_id == bid.transporter_id).first()
    if transporter:
        try:
            notification_service.emit_notification(
                db,
                transporter.user_id,
                f" Your bid of ₹{bid.amount} was accepted! Proceed to pickup.",
                "BID_ACCEPTED",
                f"/transporter-dashboard?tab=jobs"
            )
        except Exception:
            pass
            
    return {
        "status": "success",
        "delivery": _build_delivery_response(delivery, db)
    }


@router.post("/delivery/{delivery_id}/bid/{bid_id}/reject", response_model=BidResponse)
def reject_bid(
    delivery_id: UUID,
    bid_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Reject a transporter bid."""
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    
    if delivery.dispatch_stage != DispatchStage.BIDDING:
        raise HTTPException(status_code=400, detail="Delivery is not in bidding stage")
        
    order = db.query(Order).filter(Order.id == delivery.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    # STRICT BUYER-ONLY AUTHORIZATION
    if order.buyer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized: Only the buyer who paid for this delivery can reject bids.")
    
    bid = db.query(TransporterBid).filter(
        TransporterBid.id == bid_id,
        TransporterBid.delivery_id == delivery_id
    ).first()
    
    if not bid:
        raise HTTPException(status_code=404, detail="Bid not found")
    
    bid.status = "REJECTED"
    db.add(bid)
    db.commit()
    db.refresh(bid)
    
    # Notify the transporter that their bid was rejected
    transporter = db.query(TransporterProfile).filter(TransporterProfile.user_id == bid.transporter_id).first()
    if transporter:
        try:
            notification_service.emit_notification(
                db,
                transporter.user_id,
                f"❌ Your bid of ₹{bid.amount} was rejected.",
                "BID_REJECTED",
                f"/transporter-dashboard"
            )
        except Exception:
            pass
        
    return _build_bid_response(bid, db)


def _build_bid_response(bid: TransporterBid, db: Session) -> dict:
    """Build enriched bid response with transporter info."""
    # Use pre-loaded relationship first (from selectinload in get_bids), 
    # fall back to individual query only if not loaded
    transporter = getattr(bid, 'transporter', None)
    if transporter is None and bid.transporter_id:
        transporter = db.query(TransporterProfile).filter(TransporterProfile.user_id == bid.transporter_id).first()
    return {
        "id": bid.id,
        "delivery_id": bid.delivery_id,
        "transporter_id": bid.transporter_id,
        "amount": bid.amount,
        "message": bid.message,
        "status": bid.status,
        "is_winner": bid.is_winner,
        "created_at": bid.created_at,
        "transporter_name": f"{transporter.first_name} {transporter.last_name}" if transporter else None,
        "transporter_rating": transporter.rating if transporter else None,
        "transporter_trips": transporter.total_completed_trips if transporter else None,
        "transporter_vehicle": transporter.vehicle_number if transporter else None,
    }


# ========================================================================
#  GPS TRACKING ENDPOINTS
# ========================================================================

@router.post("/delivery/{delivery_id}/location")
def update_delivery_location(
    delivery_id: UUID,
    location: LocationUpdate,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """
    Update transporter's live GPS location during an active delivery.
    Called periodically from the transporter app.
    """
    if not current_user.transporter_profile:
        raise HTTPException(status_code=403, detail="Only transporters can update location")
    
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    
    if delivery.transporter_id != current_user.transporter_profile.id:
        raise HTTPException(status_code=403, detail="Not authorized for this delivery")
    
    # Update delivery tracking
    delivery.last_transporter_lat = location.lat
    delivery.last_transporter_lng = location.lng
    db.add(delivery)
    
    # Also update transporter's current location
    transporter = current_user.transporter_profile
    transporter.current_location_lat = location.lat
    transporter.current_location_lng = location.lng
    db.add(transporter)
    
    db.commit()
    
    return {"status": "ok", "lat": location.lat, "lng": location.lng}


async def _get_google_maps_data(origin: str, destination: str):
    """Fetch distance, duration, and directions from Google Maps API."""
    if not settings.GOOGLE_MAPS_API_KEY:
        return None
    
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            res = {
                "distance": None,
                "duration": None,
                "polyline": None
            }
            
            # 1. Distance Matrix for precise ETA/Distance
            dm_url = f"https://maps.googleapis.com/maps/api/distancematrix/json?origins={origin}&destinations={destination}&key={settings.GOOGLE_MAPS_API_KEY}"
            dm_resp = await client.get(dm_url)
            dm_data = dm_resp.json()
            
            if dm_data.get("status") == "REQUEST_DENIED":
                print("DEBUG: Google Maps billing not enabled, skipping API calls")
                return None
            
            if dm_data.get("status") == "OK":
                row = dm_data["rows"][0]["elements"][0]
                if row.get("status") == "OK":
                    res["distance"] = row["distance"]["text"]
                    res["duration"] = row["duration"]["text"]

            # 2. Directions for road routing polyline
            dir_url = f"https://maps.googleapis.com/maps/api/directions/json?origin={origin}&destination={destination}&key={settings.GOOGLE_MAPS_API_KEY}"
            dir_resp = await client.get(dir_url)
            dir_data = dir_resp.json()
            
            if dir_data.get("status") == "OK":
                res["polyline"] = dir_data["routes"][0]["overview_polyline"]["points"]
                
            return res
    except Exception as e:
        print(f"DEBUG: Google Maps API call failed: {e}")
        return None

async def _google_geocode(address: str):
    """Resolve address to lat/lng using Google Geocoding API."""
    if not settings.GOOGLE_MAPS_API_KEY or not address or address == "N/A":
        return None, None
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            url = f"https://maps.googleapis.com/maps/api/geocode/json?address={address}&key={settings.GOOGLE_MAPS_API_KEY}"
            resp = await client.get(url)
            data = resp.json()
            if data.get("status") == "REQUEST_DENIED":
                return None, None
            if data.get("status") == "OK":
                loc = data["results"][0]["geometry"]["location"]
                return loc["lat"], loc["lng"]
    except Exception as e:
        print(f"DEBUG: Google Geocode failed: {e}")
    return None, None

@router.get("/delivery/{delivery_id}/tracking", response_model=TrackingResponse)
async def get_delivery_tracking(
    delivery_id: UUID,
    db: Session = Depends(dependencies.get_db)
):
    """
    Get live tracking data for a delivery.
    Available to farmer/seller, buyer, and the assigned transporter.
    """
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    
    # Reuse the enriched builder for consistent data
    response = _build_delivery_response(delivery, db)

    # Add Transporter Telemetry for Map
    t_lat = delivery.last_transporter_lat or delivery.pickup_lat
    t_lng = delivery.last_transporter_lng or delivery.pickup_lng
    
    # Calculate road data if possible
    g_data = None
    if t_lat and t_lng and delivery.dropoff_lat and delivery.dropoff_lng:
        g_data = await _get_google_maps_data(f"{t_lat},{t_lng}", f"{delivery.dropoff_lat},{delivery.dropoff_lng}")

    response.update({
        "transporter_lat": t_lat,
        "transporter_lng": t_lng,
        "heading": getattr(delivery, "heading", 0),
        "estimated_distance": g_data["distance"] if g_data else None,
        "estimated_duration": g_data["duration"] if g_data else None,
        "google_directions": {"polyline": g_data["polyline"]} if g_data and g_data.get("polyline") else None
    })

    # Map to match TrackingResponse schema perfectly
    response["delivery_id"] = delivery.id
    response["pickup_address"] = response.get("order_details", {}).get("pickup_address") if response.get("order_details") else "N/A"
    response["dropoff_address"] = response.get("order_details", {}).get("dropoff_address") if response.get("order_details") else "N/A"
    response["product_name"] = response.get("product_name") or (response.get("order_details", {}).get("product_name") if response.get("order_details") else None)
    response["order_quantity"] = response.get("order_details", {}).get("quantity") if response.get("order_details") else None
    response["cargo_weight_kg"] = response["order_quantity"]
    
    transporter = db.query(TransporterProfile).filter(TransporterProfile.user_id == delivery.transporter_id).first() if delivery.transporter_id else None
    response["vehicle_capacity_kg"] = float(transporter.capacity_kg) if transporter and transporter.capacity_kg else None
    response["remaining_capacity_kg"] = float(transporter.capacity_kg) if transporter and transporter.capacity_kg else None
    
    response["pickup_name"] = response.get("seller_name")
    response["dropoff_name"] = response.get("buyer_name")

    return response



# ========================================================================
#  LIVE TRACKING & STATUS UPDATES (SWIGGY/UBER STYLE)
# ========================================================================

@router.patch("/delivery/{delivery_id}/status")
def update_delivery_live_status(
    delivery_id: UUID,
    status_update: DeliveryStatusUpdate,
    db: Session = Depends(dependencies.get_db),
    current_transporter: TransporterProfile = Depends(get_current_kyc_verified_transporter)
):
    """
    Transporter updates delivery status. Logs the transition.
    """
    delivery = db.query(Delivery).filter(
        Delivery.id == delivery_id,
        Delivery.transporter_id == current_transporter.id
    ).first()
    
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found or unauthorized")
        
    delivery.status = status_update.status
    
    # Auto-Accept/Assign if updating status from PENDING
    if delivery.dispatch_stage in [DispatchStage.AUTO_ASSIGN, DispatchStage.BROADCAST]:
        delivery.dispatch_stage = DispatchStage.ASSIGNED
        delivery.stage_expires_at = None
    
    if status_update.status == DeliveryStatus.PICKUP_COMPLETED:
        delivery.actual_pickup_time = datetime.now(timezone.utc)
    elif status_update.status == DeliveryStatus.DELIVERED:
        delivery.actual_delivery_time = datetime.now(timezone.utc)
        
    # Log the status
    log_entry = DeliveryStatusLog(delivery_id=delivery.id, status=status_update.status)
    db.add(log_entry)
    
    db.commit()
    
    # Broadcast status change
    from app.core.sockets import manager
    asyncio.create_task(manager.broadcast_to_room(
        f"delivery_{delivery_id}",
        {"type": "status_update", "status": status_update.status.value, "delivery_id": str(delivery_id)}
    ))
    
    return {"message": "Status updated", "status": delivery.status}

@router.post("/delivery/{delivery_id}/location")
def update_live_location(
    delivery_id: UUID,
    location: LocationUpdate,
    db: Session = Depends(dependencies.get_db),
    current_transporter: TransporterProfile = Depends(get_current_kyc_verified_transporter)
):
    """
    Transporter pushes live GPS coordinates.
    """
    delivery = db.query(Delivery).filter(
        Delivery.id == delivery_id,
        Delivery.transporter_id == current_transporter.id
    ).first()
    
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
        
    delivery.last_transporter_lat = location.lat
    delivery.last_transporter_lng = location.lng
    
    # Save breadcrumb
    loc_entry = TransporterLocation(
        transporter_id=current_transporter.id,
        latitude=location.lat,
        longitude=location.lng
    )
    db.add(loc_entry)
    db.commit()
    
    # Broadcast location
    from app.core.sockets import manager
    asyncio.create_task(manager.broadcast_to_room(
        f"delivery_{delivery_id}",
        {
            "type": "location_update",
            "lat": location.lat,
            "lng": location.lng,
            "heading": getattr(location, "heading", 0), # Optional heading for rotation
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    ))
    
    return {"status": "ok"}

@router.websocket("/ws/tracking/{delivery_id}")
async def tracking_websocket(websocket: WebSocket, delivery_id: str):
    """
    WebSocket endpoint for realtime logistics tracking.
    Clients (Buyer, Seller) connect here to receive live map updates.
    """
    from app.core.sockets import manager
    room_id = f"delivery_{delivery_id}"
    await manager.connect(websocket, room_id)
    try:
        while True:
            # Keep connection alive and handle incoming (e.g. chat or pings)
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id)
