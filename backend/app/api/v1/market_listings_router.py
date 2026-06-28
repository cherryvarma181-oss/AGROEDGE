from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload, selectinload
from typing import List, Optional
from uuid import UUID
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import os
import shutil
import uuid
# pyrefly: ignore [missing-import]
import razorpay

from app.api import dependencies
from app.models.listing import Listing as ListingDBModel
from app.models.category import Category as CategoryModel
from app.models.product import Product as ProductModel
from app.models.user import User as UserModel
from app.models.bid import Bid as BidModel
from app.models.wishlist import Wishlist as WishlistModel
from app.models.auction_winner import AuctionWinner
from app.models.participation_fee import ParticipationFee
from app.models.setting import AppSetting
from app.services.notification_service import notification_service
from app.models.pricing import MarketPrice, CategoryRule
from app.models.order import Order as OrderModel
from app.models.delivery import Delivery as DeliveryModel, DeliveryStatus, DispatchStage
from app.models.buyer import Buyer as BuyerModel
from app.models.review import Review
from app.models.transporter import TransporterProfile
from app.models.certification import Certification, CertificationStatus
from app.schemas.listing_bid import (
    Listing, ListingCreate, ListingUpdate, ListingGrid
)
from app.schemas.category_product import Category, Product
from app.schemas.order import OrderResponse, OrderCreate

class PresignedUrlRequestItem(BaseModel):
    filename: str
    content_type: str

class PresignedUrlRequest(BaseModel):
    files: List[PresignedUrlRequestItem]

class WishlistResponse(BaseModel):
    status: str
    listing_id: UUID
from app.services.pricing_service import PricingService
from app.services.matching_service import matching_service
from app.api.v1.market_utils import (
    calculate_order_logistics,
    sync_listing_coordinates,
    check_listing_verification,
    check_auction_expiry,
    populate_winner_info,
    populate_order_address,
    notify_low_stock_if_needed,
    CERT_GATED_FARMING_TYPES
)
from app.core.config import settings

router = APIRouter()



import time
from threading import Lock

class ListingsCache:
    def __init__(self, ttl=30):
        self._cache = {}
        self._ttl = ttl
        self._lock = Lock()

    def get(self, key):
        with self._lock:
            if key in self._cache:
                data, expiry = self._cache[key]
                if time.time() < expiry:
                    return data
                del self._cache[key]
        return None

    def set(self, key, data):
        with self._lock:
            self._cache[key] = (data, time.time() + self._ttl)

grid_cache = ListingsCache(ttl=30)

UPLOAD_DIR = os.path.join("uploads", "listings")
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/upload-media")
async def upload_media(
    images: List[UploadFile] = File(...),
    video: Optional[UploadFile] = File(None),
    current_user = Depends(dependencies.get_current_user)
):
    """Upload multiple images and an optional video for a listing."""
    profile = current_user.farmer_profile or current_user.seller_profile
    if "farmer" in current_user.roles or "seller" in current_user.roles:
        if not profile or not profile.id_verified:
            raise HTTPException(
                status_code=403,
                detail="Your account is not yet verified. Please complete your KYC and wait for admin approval."
            )
    
    from app.services.storage_service import storage_service
    image_urls = []
    for image in images:
        url = storage_service.upload_file(image, folder="listings")
        image_urls.append(url)

    video_url = None
    if video:
        video_url = storage_service.upload_file(video, folder="listings")

    return {"images": image_urls, "video_url": video_url}

@router.post("/presigned-urls")
async def generate_presigned_urls(
    request: PresignedUrlRequest,
    current_user = Depends(dependencies.get_current_user)
):
    """Generate presigned URLs for direct S3 uploads from the client."""
    profile = current_user.farmer_profile or current_user.seller_profile
    if "farmer" in current_user.roles or "seller" in current_user.roles:
        if not profile or not profile.id_verified:
            raise HTTPException(
                status_code=403,
                detail="Your account is not yet verified. Please complete your KYC and wait for admin approval."
            )
            
    from app.services.storage_service import storage_service
    results = []
    
    for file_req in request.files:
        try:
            url_data = storage_service.generate_presigned_put_url(
                filename=file_req.filename,
                content_type=file_req.content_type,
                folder="listings"
            )
            results.append({
                "filename": file_req.filename,
                "uploadUrl": url_data["uploadUrl"],
                "publicUrl": url_data["publicUrl"]
            })
        except ValueError as e:
            raise HTTPException(status_code=500, detail="Storage service misconfigured")
        except Exception as e:
            raise HTTPException(status_code=500, detail="Failed to generate upload URL")
            
    return {"urls": results}

@router.get("/categories", response_model=List[Category])
def get_categories(db: Session = Depends(dependencies.get_db)):
    """Fetch all top-level categories with children."""
    return db.query(CategoryModel).filter(CategoryModel.parent_id == None).options(
        selectinload(CategoryModel.children).selectinload(CategoryModel.children)
    ).all()

@router.get("/categories/{category_id}/products", response_model=List[Product])
def get_products_by_category(category_id: UUID, db: Session = Depends(dependencies.get_db)):
    """Fetch all products belonging to a specific category."""
    return db.query(ProductModel).filter(ProductModel.category_id == category_id).all()

@router.get("/listings", response_model=List[ListingGrid])
def get_listings(
    category_id: Optional[UUID] = None,
    transaction_mode: Optional[str] = None,
    price_type: Optional[str] = None,
    status: Optional[str] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: Optional[float] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user_optional)
):
    """Fetch listings with optional filters."""
    now = datetime.now(timezone.utc)
    
    # 1. Check RAM Cache (Bypass if using Geo-filters to save memory)
    use_cache = lat is None and lng is None
    cache_key = f"{status}_{category_id}_{transaction_mode}_{price_type}_{skip}_{limit}"
    
    cached_dicts = None
    if use_cache:
        cached_dicts = grid_cache.get(cache_key)

    if cached_dicts is not None:
        # Shallow copy and isolate mutable nested keys
        results = [{"winner_info": dict(r.get("winner_info") or {}), **r} for r in cached_dicts]
    else:
        query = db.query(ListingDBModel).options(
            joinedload(ListingDBModel.product).joinedload(ProductModel.category),
            joinedload(ListingDBModel.seller).joinedload(UserModel.farmer_profile),
            joinedload(ListingDBModel.seller).joinedload(UserModel.seller_profile),
            selectinload(ListingDBModel.seller, UserModel.reviews_received),
            joinedload(ListingDBModel.category)
        )

        if status == "ALL":
            query = query.filter(ListingDBModel.status != "DELETED")
        elif status == "UPCOMING":
            query = query.filter(ListingDBModel.status == "SCHEDULED", ListingDBModel.scheduled_start_time > now)
        elif status:
            query = query.filter(ListingDBModel.status == status)
        else:
            query = query.filter(ListingDBModel.status == "ACTIVE")

        if category_id: query = query.filter(ListingDBModel.category_id == category_id)
        if transaction_mode: query = query.filter(ListingDBModel.transaction_mode == transaction_mode)
        if price_type: query = query.filter(ListingDBModel.price_type == price_type)

        if lat is not None and lng is not None:
            if radius_km:
                import math
                lat_delta = radius_km / 111.0
                lng_delta = radius_km / (111.0 * math.cos(math.radians(lat))) if math.cos(math.radians(lat)) != 0 else 0
                
                query = query.filter(
                    ListingDBModel.pickup_lat.between(lat - lat_delta, lat + lat_delta),
                    ListingDBModel.pickup_lng.between(lng - lng_delta, lng + lng_delta)
                )

            cos_arg = (
                func.cos(func.radians(lat)) * 
                func.cos(func.radians(ListingDBModel.pickup_lat)) * 
                func.cos(func.radians(ListingDBModel.pickup_lng) - func.radians(lng)) + 
                func.sin(func.radians(lat)) * 
                func.sin(func.radians(ListingDBModel.pickup_lat))
            )
            clamped_cos_arg = func.least(func.greatest(cos_arg, -1.0), 1.0)
            dist_expr = func.acos(clamped_cos_arg) * 6371
            query = query.add_columns(dist_expr.label("distance_km"))
            if radius_km: query = query.filter(dist_expr <= radius_km)

        query = query.order_by(ListingDBModel.is_promoted.desc(), ListingDBModel.created_at.desc())
        
        raw_results = query.offset(skip).limit(limit).all()
        listings = []
        for row in raw_results:
            try:
                # If row is a tuple/Row from add_columns
                l = row[0]
                dist = row[1]
            except (TypeError, IndexError, KeyError):
                # If row is just the ListingDBModel directly
                l = row
                dist = None
            l.distance_km = dist
            listings.append(l)

        # Bulk-fetch bids count
        bids_counts = {}
        auction_ids = [l.id for l in listings if l.price_type == "AUCTION"]
        if auction_ids:
            bids_grouped = db.query(
                BidModel.listing_id, func.count(BidModel.id)
            ).filter(
                BidModel.listing_id.in_(auction_ids)
            ).group_by(BidModel.listing_id).all()
            bids_counts = {r[0]: r[1] for r in bids_grouped}

        # Bulk-fetch Winners
        listing_ids = [l.id for l in listings]
        all_winners = []
        if listing_ids:
            all_winners = db.query(AuctionWinner).options(
                joinedload(AuctionWinner.buyer).joinedload(UserModel.buyer_profile),
                joinedload(AuctionWinner.buyer).joinedload(UserModel.credit_score_record)
            ).filter(AuctionWinner.listing_id.in_(listing_ids)).all()
            
        # Bulk-fetch Certifications for Verification
        farmer_ids = set()
        seller_ids = set()
        for l in listings:
            if l.seller:
                if l.seller.farmer_profile: farmer_ids.add(l.seller.farmer_profile.farmer_id)
                if l.seller.seller_profile: seller_ids.add(l.seller.seller_profile.seller_id)
                
        all_certs = []
        if farmer_ids or seller_ids:
            from sqlalchemy import or_
            cert_filters = [Certification.status == CertificationStatus.VALID]
            user_or_filters = []
            if farmer_ids: user_or_filters.append(Certification.farmer_id.in_(farmer_ids))
            if seller_ids: user_or_filters.append(Certification.seller_id.in_(seller_ids))
            if user_or_filters:
                cert_filters.append(or_(*user_or_filters))
                all_certs = db.query(Certification).filter(*cert_filters).all()

        for l in listings:
            populate_winner_info(
                l, db, None, # No user personalization in cache
                preloaded_winners=all_winners, 
                preloaded_user_ordered=False
            )
            l.participation_fee_paid = False
            l.is_wishlisted = False
            l.bids_count = bids_counts.get(l.id, 0)
            l.is_verified = check_listing_verification(l, db, preloaded_certs=all_certs)
        
        # Serialize and cache the base un-personalized grid
        from fastapi.encoders import jsonable_encoder
        results = [ListingGrid.model_validate(l).model_dump() for l in listings]
        if use_cache:
            grid_cache.set(cache_key, results)

    # 2. Instant Personalization Loop (from RAM Cache or DB results)
    if current_user:
        # Fetch minimal personal data
        wishlisted_records = db.query(WishlistModel.listing_id).filter(
            WishlistModel.user_id == current_user.id,
            WishlistModel.listing_id.in_([r['id'] for r in results])
        ).all()
        wishlist_set = {str(r[0]) for r in wishlisted_records}
        
        fixed_ids = [r['id'] for r in results if r['price_type'] == "FIXED"]
        user_ordered_set = set()
        if fixed_ids:
            user_orders = db.query(OrderModel.listing_id).filter(
                OrderModel.listing_id.in_(fixed_ids),
                OrderModel.buyer_id == current_user.id
            ).all()
            user_ordered_set = {str(r[0]) for r in user_orders}
            
        for r in results:
            r['is_wishlisted'] = str(r['id']) in wishlist_set
            
            # Simplified winner info adjustment for current_user if ordered
            if str(r['id']) in user_ordered_set and r['price_type'] == "FIXED":
                if not r.get('winner_info'):
                    r['winner_info'] = {}
                r['winner_info']['is_winner'] = True
                r['winner_info']['status'] = "CONFIRMED"

    return results

@router.get("/my-listings/counts")
def get_my_listing_counts(
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Get fast aggregation counts for the dashboard tabs."""
    if not current_user.farmer_profile and not current_user.seller_profile:
        return {"active": 0, "scheduled": 0, "pending": 0, "rejected": 0, "stopped": 0, "completed": 0}

    counts = db.query(ListingDBModel.status, func.count(ListingDBModel.id)).filter(
        ListingDBModel.seller_user_id == current_user.id,
        ListingDBModel.status != "DELETED"
    ).group_by(ListingDBModel.status).all()

    status_map = {r[0]: r[1] for r in counts}

    return {
        "active": status_map.get("ACTIVE", 0),
        "scheduled": status_map.get("SCHEDULED", 0),
        "pending": status_map.get("PENDING", 0),
        "rejected": status_map.get("REJECTED", 0),
        "stopped": status_map.get("STOPPED", 0),
        "completed": status_map.get("SOLD", 0) + status_map.get("EXPIRED", 0) + status_map.get("WINNER_SELECTION", 0)
    }

@router.get("/my-listings")
def get_my_listings(
    tab: Optional[str] = None,
    search_query: Optional[str] = None,
    sort_by: Optional[str] = "latest",
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch current user's listings with server-side filtering and pagination."""
    if not current_user.farmer_profile and not current_user.seller_profile:
        return {"total_count": 0, "data": []}

    query = db.query(ListingDBModel).options(
        joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(ListingDBModel.category),
        joinedload(ListingDBModel.seller).joinedload(UserModel.farmer_profile),
        joinedload(ListingDBModel.seller).joinedload(UserModel.seller_profile),
        selectinload(ListingDBModel.orders),
        selectinload(ListingDBModel.bids).joinedload(BidModel.bidder),
        selectinload(ListingDBModel.winners).joinedload(AuctionWinner.buyer)
    ).filter(ListingDBModel.seller_user_id == current_user.id, ListingDBModel.status != "DELETED")

    # Filter by tab
    if tab == 'active':
        query = query.filter(ListingDBModel.status == "ACTIVE")
    elif tab == 'scheduled':
        query = query.filter(ListingDBModel.status == "SCHEDULED")
    elif tab == 'pending':
        query = query.filter(ListingDBModel.status == "PENDING")
    elif tab == 'rejected':
        query = query.filter(ListingDBModel.status == "REJECTED")
    elif tab == 'stopped':
        query = query.filter(ListingDBModel.status == "STOPPED")
    elif tab == 'completed':
        query = query.filter(ListingDBModel.status.in_(["SOLD", "EXPIRED", "WINNER_SELECTION"]))

    # Filter by search_query
    if search_query:
        from sqlalchemy import or_
        q = f"%{search_query}%"
        # Since we use joinedload above, we can directly filter, but for Product and Category we might need outer joins or just use any() / has() to avoid breaking the query
        query = query.outerjoin(ProductModel, ListingDBModel.product_id == ProductModel.id)\
                     .outerjoin(CategoryModel, ListingDBModel.category_id == CategoryModel.id)\
                     .filter(
            or_(
                ListingDBModel.title.ilike(q),
                ListingDBModel.farming_type.ilike(q),
                ListingDBModel.pickup_village.ilike(q),
                ListingDBModel.pickup_district.ilike(q),
                ProductModel.name.ilike(q),
                CategoryModel.name.ilike(q)
            )
        )

    total_count = query.count()

    if sort_by == 'oldest':
        query = query.order_by(ListingDBModel.created_at.asc())
    elif sort_by == 'priceLow':
        query = query.order_by(ListingDBModel.base_price.asc())
    elif sort_by == 'priceHigh':
        query = query.order_by(ListingDBModel.base_price.desc())
    else: # latest
        query = query.order_by(ListingDBModel.created_at.desc())

    listings = query.offset(skip).limit(limit).all()
    
    # Bulk-fetch bids count to avoid N+1 queries
    bids_counts = {}
    auction_ids = [l.id for l in listings if l.price_type == "AUCTION"]
    if auction_ids:
        bids_grouped = db.query(BidModel.listing_id, func.count(BidModel.id)).filter(BidModel.listing_id.in_(auction_ids)).group_by(BidModel.listing_id).all()
        bids_counts = {r[0]: r[1] for r in bids_grouped}

    # Bulk-fetch Winners
    listing_ids = [l.id for l in listings]
    all_winners = []
    if listing_ids:
        all_winners = db.query(AuctionWinner).options(
            joinedload(AuctionWinner.buyer).joinedload(UserModel.buyer_profile),
            joinedload(AuctionWinner.buyer).joinedload(UserModel.credit_score_record)
        ).filter(AuctionWinner.listing_id.in_(listing_ids)).all()

    # Bulk-fetch Certifications for Verification
    farmer_ids = set()
    seller_ids = set()
    for l in listings:
        if l.seller:
            if l.seller.farmer_profile: farmer_ids.add(l.seller.farmer_profile.farmer_id)
            if l.seller.seller_profile: seller_ids.add(l.seller.seller_profile.seller_id)
            
    all_certs = []
    if farmer_ids or seller_ids:
        from sqlalchemy import or_
        cert_filters = [Certification.status == CertificationStatus.VALID]
        user_or_filters = []
        if farmer_ids: user_or_filters.append(Certification.farmer_id.in_(farmer_ids))
        if seller_ids: user_or_filters.append(Certification.seller_id.in_(seller_ids))
        if user_or_filters:
            cert_filters.append(or_(*user_or_filters))
            all_certs = db.query(Certification).filter(*cert_filters).all()

    for l in listings:
        populate_winner_info(l, db, current_user, preloaded_winners=all_winners)
        l.participation_fee_paid = False
        l.bids_count = bids_counts.get(l.id, 0)
        l.is_verified = check_listing_verification(l, db, preloaded_certs=all_certs)
    
    from app.schemas.listing_bid import ListingGrid
    data = [ListingGrid.model_validate(l).model_dump() for l in listings]
    return {"total_count": total_count, "data": data}

@router.get("/listings/{listing_id}", response_model=Listing)
def get_listing(
    listing_id: str,
    order_id: Optional[str] = None,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user_optional)
):
    """Fetch single listing detail."""
    clean_id = listing_id.replace("order-", "") if listing_id.startswith("order-") else listing_id
    try:
        id_uuid = UUID(clean_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid ID format")

    db_listing = db.query(ListingDBModel).options(
        joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(ListingDBModel.seller).joinedload(UserModel.farmer_profile),
        joinedload(ListingDBModel.seller).joinedload(UserModel.seller_profile),
        joinedload(ListingDBModel.seller).joinedload(UserModel.credit_score_record),
        joinedload(ListingDBModel.category),
        selectinload(ListingDBModel.bids).joinedload(BidModel.bidder),
        joinedload(ListingDBModel.buyer),
        selectinload(ListingDBModel.orders).joinedload(OrderModel.buyer),
        selectinload(ListingDBModel.orders).joinedload(OrderModel.delivery_address_rel),
        selectinload(ListingDBModel.orders).selectinload(OrderModel.delivery).joinedload(DeliveryModel.transporter).joinedload(TransporterProfile.user)
    ).filter(ListingDBModel.id == id_uuid).first()
    
    if not db_listing:
        order = db.query(OrderModel).filter(OrderModel.id == id_uuid).first()
        if order:
            db_listing = order.listing
            order_id = str(order.id)
        
    if not db_listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    db_listing = check_auction_expiry(db_listing, db)
    db.commit()
    db.refresh(db_listing)
    
    populate_winner_info(db_listing, db, current_user, order_id=order_id)
    
    if db_listing.price_type == "AUCTION":
        if db_listing.participation_fee_percent is None:
            is_farmer = db_listing.seller and "farmer" in db_listing.seller.roles
            if is_farmer:
                db_listing.participation_fee_percent = Decimal("0.0")
            else:
                p_fee = db.query(AppSetting).filter(AppSetting.key == "auction_participation_fee_percent").first()
                db_listing.participation_fee_percent = Decimal(p_fee.value) if p_fee else Decimal("1.0")
    else:
        db_listing.participation_fee_percent = Decimal("0.0")

    if current_user:
        db_listing.is_wishlisted = db.query(WishlistModel).filter(WishlistModel.user_id == current_user.id, WishlistModel.listing_id == db_listing.id).first() is not None
        if db_listing.price_type == "AUCTION":
            fee_record = db.query(ParticipationFee).filter(ParticipationFee.listing_id == db_listing.id, ParticipationFee.buyer_id == current_user.id, ParticipationFee.status == "PAID").first()
            db_listing.participation_fee_paid = fee_record is not None
            db_listing.participation_fee_reward_credited = fee_record.reward_credited if fee_record else False
        else:
            db_listing.participation_fee_paid = False
            
        # Populate review status for orders
        from app.models.review import Review
        order_ids = [o.id for o in db_listing.orders]
        if order_ids:
            reviews = db.query(Review.order_id, Review.transporter_id).filter(
                Review.order_id.in_(order_ids),
                Review.reviewer_id == current_user.id
            ).all()
            seller_reviews = {r.order_id for r in reviews if r.transporter_id is None}
            transporter_reviews = {r.order_id for r in reviews if r.transporter_id is not None}
            
            for o in db_listing.orders:
                o.is_reviewed = o.id in seller_reviews
                o.is_transporter_reviewed = o.id in transporter_reviews
    else:
        db_listing.is_wishlisted = False
        db_listing.participation_fee_paid = False
    
    db_listing.is_verified = check_listing_verification(db_listing, db)
    db_listing.bids_count = db.query(BidModel).filter(BidModel.listing_id == db_listing.id).count() if db_listing.price_type == "AUCTION" else 0

    p_timeout = db.query(AppSetting).filter(AppSetting.key == "payment_timeout_minutes").first()
    c_timeout = db.query(AppSetting).filter(AppSetting.key == "winner_confirmation_timeout_minutes").first()
    db_listing.payment_timeout = int(p_timeout.value) if p_timeout and p_timeout.value.isdigit() else 15
    db_listing.winner_confirmation_timeout = int(c_timeout.value) if c_timeout and c_timeout.value.isdigit() else 5
                
    return db_listing

@router.get("/listings/{listing_id}/calculate-delivery")
def calculate_delivery_charge(
    listing_id: UUID,
    quantity: float,
    address_id: Optional[UUID] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    district: Optional[str] = None,
    pincode: Optional[str] = None,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Delivery fee calculation preview."""
    db_listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not db_listing: raise HTTPException(status_code=404, detail="Listing not found")
    
    ref_price = db_listing.base_price
    if db_listing.price_type == "AUCTION":
        winner = db.query(AuctionWinner).filter(
            AuctionWinner.listing_id == listing_id,
            AuctionWinner.buyer_id == current_user.id
        ).first()
        if winner:
            ref_price = winner.bid_amount

    order_value = float(ref_price * Decimal(str(quantity)))

    delivery_fee, distance_km, is_rural, pricing = calculate_order_logistics(
        db=db, listing=db_listing, quantity=quantity, user_id=current_user.id,
        address_id=address_id, lat=lat, lng=lng, district=district, pincode=pincode,
        order_value=order_value
    )
    return {**pricing, "can_calculate": True} if pricing else {"total_fee": 0, "can_calculate": False, "message": "Location pending"}

@router.post("/listings", response_model=Listing)
def create_listing(
    listing_in: ListingCreate,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Create a new listing."""
    profile = current_user.farmer_profile or current_user.seller_profile
    if not profile or not profile.id_verified:
        raise HTTPException(status_code=403, detail="Account not verified.")

    # Rate-Limit / Idempotency Check: Block duplicate listings within 30 seconds
    from datetime import timedelta
    cutoff_time = datetime.now(timezone.utc) - timedelta(seconds=30)
    duplicate = db.query(ListingDBModel).filter(
        ListingDBModel.seller_user_id == current_user.id,
        ListingDBModel.title == listing_in.title,
        ListingDBModel.base_price == listing_in.base_price,
        ListingDBModel.created_at >= cutoff_time
    ).first()
    if duplicate:
        raise HTTPException(
            status_code=429,
            detail="You recently created an identical listing. Please wait before creating another."
        )

    listing_data = listing_in.dict()
    
    # Pricing Validation
    crop_name = listing_data.get("custom_product_name") or listing_data.get("title")
    if listing_data.get("product_id"):
        prod = db.query(ProductModel).get(listing_data["product_id"])
        if prod: crop_name = prod.name
    
    state = listing_data.get("pickup_state")
    district = listing_data.get("pickup_district")
    m_price_rec = db.query(MarketPrice).filter(MarketPrice.crop_name == crop_name, MarketPrice.location.in_([district, state])).order_by(MarketPrice.last_updated.desc()).first()
    market_price = m_price_rec.market_price if m_price_rec else Decimal("0")
    
    cat_rule = db.query(CategoryRule).filter(CategoryRule.category_id == listing_data["category_id"]).first()
    limit_percent = cat_rule.max_price_percentage if cat_rule else Decimal("30.0")

    if market_price > 0 and not PricingService.validate_price_limit(listing_data["base_price"], market_price, limit_percent):
        max_allowed = market_price + (market_price * limit_percent / Decimal("100"))
        raise HTTPException(status_code=400, detail=f"Price exceeds limit. Max allowed: ₹{max_allowed:.2f}")

    # Margin calculation
    is_promoted = listing_data.get("is_promoted", False)
    prom_margin = Decimal("0")
    if is_promoted:
        prom_margin_setting = db.query(AppSetting).filter(AppSetting.key == "promotion_margin_percent").first()
        prom_margin = Decimal(prom_margin_setting.value) if prom_margin_setting else Decimal("4.0")

    seller_disc = Decimal(listing_data.get("seller_discount_percent") or 0)
    buyer_disc = seller_disc - prom_margin
    if buyer_disc < 0: buyer_disc = Decimal("0")
    
    listing_data["platform_margin_percent"] = seller_disc - buyer_disc
    listing_data["buyer_visible_discount_percent"] = buyer_disc
    listing_data["market_price"] = market_price
    listing_data["seller_user_id"] = current_user.id
    listing_data["seller_id"] = profile.farmer_id if hasattr(profile, "farmer_id") else profile.seller_id
    listing_data["status"] = "PENDING"
    
    # Coordinate Sync
    p_lat, p_lng = sync_listing_coordinates(db, listing_data, profile)
    listing_data["pickup_lat"] = p_lat
    listing_data["pickup_lng"] = p_lng

    db_listing = ListingDBModel(**listing_data)
    db.add(db_listing)
    db.commit()
    db.refresh(db_listing)
    
    # Notify admins about the new pending listing
    seller_name = profile.first_name if hasattr(profile, 'first_name') else current_user.username
    notification_service.emit_admin_notification(
        db,
        f"📋 New listing requires approval: '{db_listing.title}' by {seller_name}.",
        "ADMIN_LISTING_PENDING",
        f"/admin/dashboard?tab=reviews"
    )
    
    return db_listing

@router.put("/listings/{listing_id}", response_model=Listing)
def update_listing(
    listing_id: UUID,
    listing_in: ListingUpdate,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Update existing listing."""
    db_listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not db_listing: raise HTTPException(status_code=404, detail="Listing not found")
    if db_listing.seller_user_id != current_user.id: raise HTTPException(status_code=403, detail="Not authorized")
    
    profile = current_user.farmer_profile or current_user.seller_profile
    if not profile or not profile.id_verified: raise HTTPException(status_code=403, detail="Account not verified")
    
    if db_listing.price_type == "AUCTION" and db.query(BidModel).filter(BidModel.listing_id == listing_id).count() > 0:
        raise HTTPException(status_code=400, detail="Cannot edit auction with bids")

    update_data = listing_in.dict(exclude_unset=True)
    if update_data.get("pickup_state"): update_data["state"] = update_data["pickup_state"]
    if update_data.get("pickup_district"): update_data["district"] = update_data["pickup_district"]

    # Partial Logic: Repopulate Coordinates if location changed
    if any(k in update_data for k in ["pickup_district", "pickup_state", "pickup_pincode", "pickup_lat", "pickup_lng"]):
        temp_data = {**db_listing.__dict__, **update_data}
        p_lat, p_lng = sync_listing_coordinates(db, temp_data, profile)
        if p_lat:
            db_listing.pickup_lat = p_lat
            db_listing.pickup_lng = p_lng

    for field, value in update_data.items(): setattr(db_listing, field, value)
    if db_listing.status in ["REJECTED", "ACTIVE"]: db_listing.status = "PENDING"
    
    db.add(db_listing)
    db.commit()
    db.refresh(db_listing)
    return db_listing

@router.delete("/listings/{listing_id}")
def delete_listing(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Delete or soft-delete a listing."""
    db_listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not db_listing: raise HTTPException(status_code=404, detail="Listing not found")
    if db_listing.seller_user_id != current_user.id: raise HTTPException(status_code=403, detail="Not authorized")
    
    has_refs = db.query(BidModel).filter(BidModel.listing_id == listing_id).count() > 0 or \
               db.query(OrderModel).filter(OrderModel.listing_id == listing_id).count() > 0
    
    if has_refs: db_listing.status = "DELETED"
    else: db.delete(db_listing)
    
    db.commit()
    return {"status": "success"}


@router.get("/search")
def search_listings(
    q: str = Query(...),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user_optional)
):
    """Search listings by title or description."""
    from sqlalchemy import or_
    query = db.query(ListingDBModel).options(
        joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(ListingDBModel.category),
        joinedload(ListingDBModel.seller).joinedload(UserModel.farmer_profile),
        joinedload(ListingDBModel.seller).joinedload(UserModel.seller_profile)
    ).filter(
        or_(
            ListingDBModel.title.ilike(f"%{q}%"),
            ListingDBModel.description.ilike(f"%{q}%"),
            ListingDBModel.custom_product_name.ilike(f"%{q}%")
        ),
        ListingDBModel.status == "ACTIVE"
    ).limit(20)
    
    listings = query.all()
    # Bulk-fetch bids count to avoid N+1 queries
    bids_counts = {}
    auction_ids = [l.id for l in listings if l.price_type == "AUCTION"]
    if auction_ids:
        bids_grouped = db.query(BidModel.listing_id, func.count(BidModel.id)).filter(BidModel.listing_id.in_(auction_ids)).group_by(BidModel.listing_id).all()
        bids_counts = {r[0]: r[1] for r in bids_grouped}

    # Bulk-fetch Winners
    listing_ids = [l.id for l in listings]
    all_winners = []
    if listing_ids:
        all_winners = db.query(AuctionWinner).options(
            joinedload(AuctionWinner.buyer).joinedload(UserModel.buyer_profile),
            joinedload(AuctionWinner.buyer).joinedload(UserModel.credit_score_record)
        ).filter(AuctionWinner.listing_id.in_(listing_ids)).all()

    # Bulk-fetch Certifications for Verification
    farmer_ids = set()
    seller_ids = set()
    for l in listings:
        if l.seller:
            if l.seller.farmer_profile: farmer_ids.add(l.seller.farmer_profile.farmer_id)
            if l.seller.seller_profile: seller_ids.add(l.seller.seller_profile.seller_id)
            
    all_certs = []
    if farmer_ids or seller_ids:
        from sqlalchemy import or_
        cert_filters = [Certification.status == CertificationStatus.VALID]
        user_or_filters = []
        if farmer_ids: user_or_filters.append(Certification.farmer_id.in_(farmer_ids))
        if seller_ids: user_or_filters.append(Certification.seller_id.in_(seller_ids))
        if user_or_filters:
            cert_filters.append(or_(*user_or_filters))
            all_certs = db.query(Certification).filter(*cert_filters).all()

    for l in listings:
        populate_winner_info(l, db, current_user, preloaded_winners=all_winners)
        l.is_verified = check_listing_verification(l, db, preloaded_certs=all_certs)
        l.bids_count = bids_counts.get(l.id, 0)

    return listings

@router.get("/listings/{listing_id}/similar")
def get_similar_listings(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user_optional)
):
    """Fetch similar listings based on category."""
    listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
        
    query = db.query(ListingDBModel).options(
        joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(ListingDBModel.category),
        joinedload(ListingDBModel.seller).joinedload(UserModel.farmer_profile),
        joinedload(ListingDBModel.seller).joinedload(UserModel.seller_profile)
    ).filter(
        ListingDBModel.category_id == listing.category_id,
        ListingDBModel.id != listing_id,
        ListingDBModel.status == "ACTIVE"
    ).limit(5)
    
    similar = query.all()
    
    # Bulk-fetch Winners
    listing_ids = [l.id for l in similar]
    all_winners = []
    if listing_ids:
        all_winners = db.query(AuctionWinner).options(
            joinedload(AuctionWinner.buyer).joinedload(UserModel.buyer_profile),
            joinedload(AuctionWinner.buyer).joinedload(UserModel.credit_score_record)
        ).filter(AuctionWinner.listing_id.in_(listing_ids)).all()

    # Bulk-fetch Certifications for Verification
    farmer_ids = set()
    seller_ids = set()
    for l in similar:
        if l.seller:
            if l.seller.farmer_profile: farmer_ids.add(l.seller.farmer_profile.farmer_id)
            if l.seller.seller_profile: seller_ids.add(l.seller.seller_profile.seller_id)
            
    all_certs = []
    if farmer_ids or seller_ids:
        from sqlalchemy import or_
        cert_filters = [Certification.status == CertificationStatus.VALID]
        user_or_filters = []
        if farmer_ids: user_or_filters.append(Certification.farmer_id.in_(farmer_ids))
        if seller_ids: user_or_filters.append(Certification.seller_id.in_(seller_ids))
        if user_or_filters:
            cert_filters.append(or_(*user_or_filters))
            all_certs = db.query(Certification).filter(*cert_filters).all()

    for l in similar:
        populate_winner_info(l, db, current_user, preloaded_winners=all_winners)
        l.is_verified = check_listing_verification(l, db, preloaded_certs=all_certs)
    return similar

@router.get("/price-suggestions")
def get_price_suggestions(
    crop_name: str = Query(...),
    location: Optional[str] = Query(None),
    db: Session = Depends(dependencies.get_db)
):
    """Fetch market price suggestions for a crop."""
    query = db.query(MarketPrice).filter(MarketPrice.crop_name.ilike(f"%{crop_name}%"))
    if location:
        query = query.filter(MarketPrice.location.ilike(f"%{location}%"))
    
    results = query.order_by(MarketPrice.last_updated.desc()).limit(10).all()
    return results

@router.get("/category-rules")
def get_category_rules(
    category_id: Optional[UUID] = Query(None),
    db: Session = Depends(dependencies.get_db)
):
    """Fetch price limit rules for categories."""
    query = db.query(CategoryRule)
    if category_id:
        query = query.filter(CategoryRule.category_id == category_id)
    return query.all()

@router.post("/listings/{listing_id}/wishlist", response_model=WishlistResponse)
def toggle_wishlist(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Toggle wishlist status."""
    existing = db.query(WishlistModel).filter(WishlistModel.user_id == current_user.id, WishlistModel.listing_id == listing_id).first()
    if existing:
        db.delete(existing)
        db.commit()
        return {"status": "removed", "listing_id": listing_id}
    else:
        new_item = WishlistModel(user_id=current_user.id, listing_id=listing_id)
        db.add(new_item)
        db.commit()
        return {"status": "added", "listing_id": listing_id}

@router.get("/wishlist", response_model=List[Listing])
def get_my_wishlist(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Get all listings in user's wishlist."""
    wishlist_items = db.query(WishlistModel).filter(WishlistModel.user_id == current_user.id).order_by(WishlistModel.created_at.desc()).offset(skip).limit(limit).all()
    listing_ids = [item.listing_id for item in wishlist_items]
    if not listing_ids: return []
    
    listings = db.query(ListingDBModel).options(
        joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(ListingDBModel.category),
        joinedload(ListingDBModel.seller).joinedload(UserModel.farmer_profile),
        joinedload(ListingDBModel.seller).joinedload(UserModel.seller_profile)
    ).filter(ListingDBModel.id.in_(listing_ids)).all()
    
    for l in listings:
        l.is_wishlisted = True
        l.participation_fee_paid = False
    return listings

@router.post("/listings/{listing_id}/purchase", response_model=OrderResponse)
def purchase_listing(
    listing_id: UUID,
    order_in: dict,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fixed-price purchase."""
    print(f"DEBUG: purchase_listing received: {order_in}")
    db_listing = db.query(ListingDBModel).filter(ListingDBModel.id == listing_id).first()
    if not db_listing: raise HTTPException(status_code=404, detail="Not found")
    if db_listing.price_type != "FIXED": raise HTTPException(status_code=400, detail="Only for fixed price")
    
    if not current_user.buyer_profile or not current_user.buyer_profile.id_verified:
        raise HTTPException(status_code=403, detail="KYC required")
    
    qty = Decimal(str(order_in.get('quantity', 0)))
    if qty <= 0: raise HTTPException(status_code=400, detail="Qty > 0")
    if qty > db_listing.quantity: raise HTTPException(status_code=400, detail="Insufficient stock")
        
    discount_pct = db_listing.buyer_visible_discount_percent or Decimal("0")
    unit_price = db_listing.base_price * (Decimal("1") - (discount_pct / Decimal("100.0")))
    total_price = qty * unit_price
    
    delivery_fee, distance_km, is_rural, pricing = calculate_order_logistics(
        db=db, listing=db_listing, quantity=float(qty), user_id=current_user.id,
        address_id=order_in.get('address_id'), delivery_method=order_in.get('delivery_method', 'DELIVERY'), order_value=float(total_price)
    )
    from app.models.setting import AppSetting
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

    db_order = OrderModel(listing_id=listing_id, buyer_id=current_user.id, quantity=qty, unit_price=unit_price, total_price=total_price, delivery_fee=delivery_fee, total_amount=total_amount, platform_fee=platform_fee, platform_gst=platform_gst, logistics_gst=logistics_gst, status="PENDING" if not is_dummy else "AWAITING_SELLER_CONFIRMATION", delivery_method=order_in.get('delivery_method', 'DELIVERY'), razorpay_order_id=razorpay_order_id)
    populate_order_address(db, db_order, current_user.id, order_in.get('address_id'))
    db.add(db_order)
    db.flush()

    db.commit()
    db.refresh(db_order)
    response = OrderResponse.from_orm(db_order)
    response.razorpay_key_id = settings.RAZORPAY_KEY_ID
    return response

@router.get("/my-purchases")
def get_my_purchases(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch user purchases (Orders) for Buyer Dashboard."""
    # Query orders where the current user is the buyer, excluding PENDING (payment in progress)
    orders = db.query(OrderModel).options(
        joinedload(OrderModel.listing).joinedload(ListingDBModel.product).joinedload(ProductModel.category),
        joinedload(OrderModel.listing).joinedload(ListingDBModel.category),
        joinedload(OrderModel.delivery).joinedload(DeliveryModel.transporter).joinedload(TransporterProfile.user)
    ).filter(
        OrderModel.buyer_id == current_user.id,
        OrderModel.status != "PENDING"
    ).order_by(OrderModel.created_at.desc()).offset(skip).limit(limit).all()
    # Bulk-fetch reviews to avoid N+1 query
    order_ids = [o.id for o in orders]
    seller_reviews = set()
    transporter_reviews = set()
    
    if order_ids:
        from app.models.review import Review
        from app.models.dispute import Dispute
        reviews = db.query(Review.order_id, Review.transporter_id).filter(
            Review.order_id.in_(order_ids),
            Review.reviewer_id == current_user.id
        ).all()
        
        for r in reviews:
            if r.transporter_id is None:
                seller_reviews.add(r.order_id)
            else:
                transporter_reviews.add(r.order_id)
                
        # Fetch active disputes
        disputes = db.query(Dispute.order_id).filter(
            Dispute.order_id.in_(order_ids),
            ~Dispute.status.in_(["RESOLVED_REFUNDED", "RESOLVED_REJECTED", "RESOLVED_PARTIAL", "CLOSED"])
        ).all()
        active_disputes = {d.order_id for d in disputes}
        
        # Fetch resolved refunds
        resolved_refund_disputes = db.query(Dispute.order_id, Dispute.refund_amount).filter(
            Dispute.order_id.in_(order_ids),
            Dispute.status.in_(["RESOLVED_REFUNDED", "RESOLVED_PARTIAL"]),
            Dispute.refund_amount > 0
        ).all()
        refund_map = {d.order_id: float(d.refund_amount) for d in resolved_refund_disputes}
    else:
        active_disputes = set()
        refund_map = {}
    
    from app.services.dispute_service import is_dispute_window_expired
    from app.models.setting import AppSetting
    
    # Pre-fetch settings to avoid N+1 queries in the loop
    setting_keys = [
        "premium_dispute_trust_score_threshold",
        "premium_dispute_order_value_threshold",
        "premium_dispute_window_hours",
        "premium_dispute_window_minutes",
        "standard_dispute_window_hours",
        "standard_dispute_window_minutes"
    ]
    settings_records = db.query(AppSetting).filter(AppSetting.key.in_(setting_keys)).all()
    prefetched_settings = {s.key: s.value for s in settings_records}
    
    result = []
    for o in orders:
        l = o.listing
        
        expired, _ = is_dispute_window_expired(db, o, prefetched_settings)
        
        # Delivery info
        delivery_data = None
        delivery_id = None
        delivery_status = None
        transporter_name = None
        if o.delivery:
            delivery_id = str(o.delivery.id)
            delivery_status = o.delivery.status.value if hasattr(o.delivery.status, 'value') else str(o.delivery.status) if o.delivery.status else None
            if o.delivery.transporter and o.delivery.transporter.user:
                transporter_name = o.delivery.transporter.user.full_name or o.delivery.transporter.user.username
            delivery_data = {
                "id": delivery_id,
                "status": delivery_status,
                "transporter": {
                    "user_id": str(o.delivery.transporter.user_id) if o.delivery.transporter and o.delivery.transporter.user_id else None,
                    "name": transporter_name
                }
            }
        
        result.append({
            "id": str(o.id),
            "order_id": str(o.id),
            "listing_id": str(l.id),
            "title": l.title,
            "images": l.images or [],
            "status": o.status,
            "quantity": float(o.quantity),
            "unit": l.unit,
            "purchase_date": o.created_at.isoformat(),
            "total_amount": float(o.total_amount or o.total_price),
            "amount_paid": float(o.total_amount or o.total_price),
            "is_reviewed": o.id in seller_reviews,
            "is_transporter_reviewed": o.id in transporter_reviews,
            "has_active_dispute": o.id in active_disputes,
            "is_dispute_window_expired": expired,
            "credit_note_amount": refund_map.get(o.id),
            "delivery_id": delivery_id,
            "delivery_status": delivery_status,
            "delivery_method": o.delivery_method,
            "transporter_name": transporter_name,
            "platform_fee": str(o.platform_fee or "0"),
            "platform_gst": str(o.platform_gst or "0"),
            "logistics_gst": str(o.logistics_gst or "0"),
            "delivery_fee": str(o.delivery_fee or "0"),
            "product": {
                "name": l.product.name if l.product else (l.custom_product_name or "Agri Product")
            },
            "category": {
                "name": l.category.name if l.category else (l.product.category.name if l.product and l.product.category else "Agri Product")
            },
            "custom_product_name": l.custom_product_name,
            "custom_category_name": l.custom_category_name,
            "listing": {
                "seller_user_id": str(l.seller_user_id) if l.seller_user_id else None
            },
            "delivery": delivery_data
        })
    return result

@router.get("/my-bids")
def get_my_bids(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch all listings the current user has placed bids on."""
    listing_ids = db.query(BidModel.listing_id).filter(BidModel.bidder_id == current_user.id).distinct().all()
    listing_ids = [r[0] for r in listing_ids]
    if not listing_ids: return []
        
    user_latest_bids = db.query(BidModel.listing_id, func.max(BidModel.timestamp).label("latest_at")).filter(BidModel.bidder_id == current_user.id).group_by(BidModel.listing_id).subquery()
    listings = db.query(ListingDBModel).options(joinedload(ListingDBModel.product).joinedload(ProductModel.category), joinedload(ListingDBModel.category)).join(user_latest_bids, ListingDBModel.id == user_latest_bids.c.listing_id).order_by(user_latest_bids.c.latest_at.desc()).offset(skip).limit(limit).all()
    
    result = []
    if listings:
        listing_id_list = [l.id for l in listings]

        # 1. Bulk Fetch Top Bids globally per listing
        top_bids = db.query(BidModel).filter(
            BidModel.listing_id.in_(listing_id_list)
        ).distinct(BidModel.listing_id).order_by(
            BidModel.listing_id, BidModel.amount.desc()
        ).all()
        top_bids_dict = {b.listing_id: b for b in top_bids}

        # 2. Bulk Fetch Top Bids for the current user per listing
        user_top_bids = db.query(BidModel).filter(
            BidModel.listing_id.in_(listing_id_list),
            BidModel.bidder_id == current_user.id
        ).distinct(BidModel.listing_id).order_by(
            BidModel.listing_id, BidModel.amount.desc()
        ).all()
        user_top_bids_dict = {b.listing_id: b for b in user_top_bids}

        # 3. Bulk Fetch Winner Info
        winners = db.query(AuctionWinner).filter(
            AuctionWinner.listing_id.in_(listing_id_list),
            AuctionWinner.buyer_id == current_user.id
        ).all()
        winners_dict = {w.listing_id: w for w in winners}

        for l in listings:
            max_bid = top_bids_dict.get(l.id)
            user_max_bid = user_top_bids_dict.get(l.id)
            winner_info = winners_dict.get(l.id)
            
            result.append({
                "id": str(l.id), "title": l.title, "base_price": float(l.base_price),
                "current_highest_bid": float(max_bid.amount) if max_bid else float(l.base_price),
                "your_highest_bid": float(user_max_bid.amount) if user_max_bid else 0.0,
                "last_bid_at": user_max_bid.timestamp.isoformat() if user_max_bid else None,
                "status": l.status, "user_is_winning": max_bid and max_bid.bidder_id == current_user.id,
                "auction_end_time": l.auction_end_time.isoformat() if l.auction_end_time else None,
                "images": l.images or [], "unit": l.unit, "quantity": float(l.quantity),
                "winner_status": winner_info.status if winner_info else (None if l.status == "ACTIVE" else "LOST"),
                "winner_rank": winner_info.rank if winner_info else None,
                "winner_confirmation_deadline": winner_info.confirmation_deadline.isoformat() if winner_info and winner_info.confirmation_deadline else None,
                "product": {
                    "name": l.product.name,
                    "category": {
                        "name": l.product.category.name
                    } if l.product and l.product.category else None
                } if l.product else None,
                "category": {
                    "name": l.category.name
                } if l.category else None,
                "custom_product_name": l.custom_product_name,
                "custom_category_name": l.custom_category_name,
            })
    return result
