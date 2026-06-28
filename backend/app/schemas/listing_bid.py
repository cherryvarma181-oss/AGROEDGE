from pydantic import BaseModel, model_validator, Field
from typing import List, Optional, Any
from uuid import UUID
from datetime import datetime
from decimal import Decimal
from .category_product import Product, Category, CategoryRead
from app.schemas.credit_score import CreditScoreRead
from app.schemas.address import AddressResponse
from app.schemas.delivery import DeliveryResponse

class ListingWinner(BaseModel):
    buyer_id: Optional[int] = None
    username: Optional[str] = None
    amount: Decimal
    status: Optional[str] = "PENDING"
    rank: Optional[int] = 1
    deadline: Optional[datetime] = None
    full_name: Optional[str] = None
    mobile_number: Optional[str] = None
    timestamp: Optional[datetime] = None
    is_public_info: Optional[bool] = False
    auto_accept: Optional[bool] = False
    credit_score: Optional[CreditScoreRead] = None

    model_config = {
        "from_attributes": True
    }

class ListingOrderDetail(BaseModel):
    id: UUID
    buyer_id: Optional[int] = None
    quantity: Decimal
    unit_price: Decimal
    total_price: Decimal
    settled_price: Optional[Decimal] = None
    delivery_fee: Optional[Decimal] = Decimal("0.00")
    platform_fee: Optional[Decimal] = Decimal("0.00")
    platform_gst: Optional[Decimal] = Decimal("0.00")
    logistics_gst: Optional[Decimal] = Decimal("0.00")
    total_amount: Decimal
    status: str
    delivery_method: Optional[str] = "DELIVERY"
    delivery_name: Optional[str] = "Buyer"
    delivery_address: Optional[str] = "Address not available"
    delivery_address_id: Optional[UUID] = None
    delivery_address_rel: Optional[AddressResponse] = None
    buyer_mobile: Optional[str] = "N/A"
    delivery: Optional[DeliveryResponse] = None

    model_config = {
        "from_attributes": True
    }
    created_at: datetime
    buyer_id: int
    buyer_username: Optional[str] = None
    buyer_full_name: Optional[str] = None
    buyer_mobile: Optional[str] = None
    is_reviewed: bool = False
    is_transporter_reviewed: bool = False

    @model_validator(mode='before')
    @classmethod
    def populate_fields(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            # It's an ORM object (Order model instance)
            order = data
            
            # Serialize Delivery
            delivery_data = None
            if hasattr(order, 'delivery') and order.delivery:
                d = order.delivery
                t = d.transporter
                transporter_data = None
                if t:
                    # Look up transporter user mobile
                    t_mobile = "N/A"
                    if hasattr(t, 'user') and t.user:
                        t_mobile = getattr(t.user, 'mobile_number', 'N/A')
                    
                    name_parts = filter(None, [t.first_name, t.last_name])
                    full_name = " ".join(name_parts)
                    
                    transporter_data = {
                        "id": str(t.id),
                        "user_id": str(t.user_id) if hasattr(t, 'user_id') and t.user_id else None,
                        "name": (t.business_name or full_name or "Transporter").strip(),
                        "first_name": t.first_name,
                        "last_name": t.last_name,
                        "vehicle_type": (t.vehicle_type.value if hasattr(t.vehicle_type, 'value') else str(t.vehicle_type)) if t.vehicle_type else "Vehicle",
                        "vehicle_number": t.vehicle_number or "N/A",
                        "mobile": t_mobile
                    }
                
                delivery_data = {
                    "id": str(d.id),
                    "order_id": str(d.order_id),
                    "status": d.status.value if hasattr(d.status, 'value') else str(d.status),
                    "dispatch_stage": d.dispatch_stage.value if hasattr(d.dispatch_stage, 'value') else str(d.dispatch_stage),
                    "pickup_lat": d.pickup_lat,
                    "pickup_lng": d.pickup_lng,
                    "dropoff_lat": d.dropoff_lat,
                    "dropoff_lng": d.dropoff_lng,
                    "last_transporter_lat": d.last_transporter_lat,
                    "last_transporter_lng": d.last_transporter_lng,
                    "estimated_price": float(d.estimated_price) if d.estimated_price is not None else 0.0,
                    "created_at": d.created_at,
                    "actual_delivery_time": d.actual_delivery_time,
                    "transporter": transporter_data
                }
            
            # Check if buyer reviewed
            is_reviewed = getattr(order, 'is_reviewed', False)
            is_transporter_reviewed = getattr(order, 'is_transporter_reviewed', False)
            
            if hasattr(order, 'order_reviews') and order.order_reviews:
                if not is_reviewed:
                    is_reviewed = any(r.reviewer_id == order.buyer_id for r in order.order_reviews)
                if not is_transporter_reviewed:
                    is_transporter_reviewed = any(r.reviewer_id == order.buyer_id and r.transporter_id is not None for r in order.order_reviews)
            
            # Let's resolve buyer fields safely
            buyer_username = "N/A"
            buyer_full_name = "N/A"
            buyer_mobile = "N/A"
            if hasattr(order, 'buyer') and order.buyer:
                buyer_username = order.buyer.username or "N/A"
                if hasattr(order.buyer, 'buyer_profile') and order.buyer.buyer_profile:
                    bp = order.buyer.buyer_profile
                    buyer_full_name = f"{bp.first_name or ''} {bp.last_name or ''}".strip()
                if not buyer_full_name or buyer_full_name == "":
                    buyer_full_name = order.buyer.full_name or "N/A"
                buyer_mobile = order.buyer.mobile_number or "N/A"
            
            # If order has delivery_mobile, use it as priority
            if getattr(order, 'delivery_mobile', None):
                buyer_mobile = order.delivery_mobile
            
            return {
                "id": order.id,
                "quantity": order.quantity,
                "unit_price": order.unit_price,
                "total_price": order.total_price,
                "settled_price": order.total_price,
                "delivery_fee": order.delivery_fee,
                "platform_fee": order.platform_fee,
                "platform_gst": order.platform_gst,
                "logistics_gst": order.logistics_gst,
                "total_amount": order.total_amount,
                "status": order.status,
                "delivery_method": order.delivery_method,
                "delivery_name": order.delivery_name,
                "delivery_address": order.delivery_address,
                "delivery_address_id": order.delivery_address_id,
                "delivery_address_rel": order.delivery_address_rel,
                "buyer_id": order.buyer_id,
                "buyer_username": buyer_username,
                "buyer_full_name": buyer_full_name,
                "buyer_mobile": buyer_mobile,
                "delivery": delivery_data,
                "created_at": order.created_at,
                "is_reviewed": is_reviewed,
                "is_transporter_reviewed": is_transporter_reviewed
            }
        return data

class SellerInfo(BaseModel):
    farmer_id: Optional[UUID] = None
    seller_id: Optional[UUID] = None
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    last_name: Optional[str] = None
    full_name: Optional[str] = None
    mobile_number: Optional[str] = None
    id_verified: Optional[bool] = False
    bank_verified: Optional[bool] = False
    photo_url: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    roles: Optional[list[str]] = None
    farming_type: Optional[str] = None
    average_rating: Optional[float] = 0.0
    review_count: Optional[int] = 0
    credit_score: Optional[CreditScoreRead] = None

    model_config = {
        "from_attributes": True
    }

class ListingBase(BaseModel):
    category_id: Optional[UUID] = None
    product_id: Optional[UUID] = None
    title: str
    description: Optional[str] = None
    transaction_mode: str
    price_type: str
    base_price: Decimal
    min_bid_increment: Decimal = 0
    quantity: Decimal
    low_stock_threshold: Optional[Decimal] = 0
    unit: str
    images: Optional[List[str]] = None
    video_url: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    custom_category_name: Optional[str] = None
    custom_sub_category_name: Optional[str] = None
    custom_product_name: Optional[str] = None
    scheduled_start_time: Optional[datetime] = None
    auction_end_time: Optional[datetime] = None
    stopped_at: Optional[datetime] = None
    participation_fee_percent: Optional[Decimal] = None
    commission_percent: Optional[Decimal] = None
    market_price: Optional[Decimal] = None
    grade: Optional[str] = None
    is_promoted: bool = False
    seller_discount_percent: Decimal = 0
    winner_confirmation_timeout: Optional[int] = None
    payment_timeout: Optional[int] = None
    pickup_name: Optional[str] = None
    pickup_country: Optional[str] = "India"
    pickup_state: Optional[str] = None
    pickup_district: Optional[str] = None
    pickup_village: Optional[str] = None
    pickup_pincode: Optional[str] = None
    pickup_lat: Optional[float] = None
    pickup_lng: Optional[float] = None
    weight_in_kg: Optional[Decimal] = 1.0
    farming_type: Optional[str] = None
    buy_now_price: Optional[Decimal] = None
    pickup_address_id: Optional[UUID] = None
    pickup_address: Optional[AddressResponse] = None

    @model_validator(mode='before')
    @classmethod
    def convert_empty_to_none(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Fields that are required strings should not be converted to None
            required_strings = {
                'pickup_name', 'pickup_state', 'pickup_district', 
                'pickup_village', 'pickup_pincode', 'farming_type', 'title'
            }
            for k, v in data.items():
                if v == "" and k not in required_strings:
                    data[k] = None
        return data


class ListingCreate(ListingBase):
    pickup_name: str
    pickup_state: str
    pickup_district: str
    pickup_village: str
    pickup_pincode: str
    farming_type: str

    @model_validator(mode='after')
    def validate_categories_and_products(self) -> 'ListingCreate':
        if not self.category_id and not self.custom_category_name:
            raise ValueError("Listing category is required")
        if not self.product_id and not self.custom_product_name:
            raise ValueError("Specific product is required")
        return self

class ListingUpdate(BaseModel):
    category_id: Optional[UUID] = None
    product_id: Optional[UUID] = None
    title: Optional[str] = None
    description: Optional[str] = None
    transaction_mode: Optional[str] = None
    price_type: Optional[str] = None
    base_price: Optional[Decimal] = None
    min_bid_increment: Optional[Decimal] = None
    quantity: Optional[Decimal] = None
    low_stock_threshold: Optional[Decimal] = None
    unit: Optional[str] = None
    images: Optional[List[str]] = None
    video_url: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    custom_category_name: Optional[str] = None
    custom_sub_category_name: Optional[str] = None
    custom_product_name: Optional[str] = None
    scheduled_start_time: Optional[datetime] = None
    auction_end_time: Optional[datetime] = None
    stopped_at: Optional[datetime] = None
    participation_fee_percent: Optional[Decimal] = None
    commission_percent: Optional[Decimal] = None
    market_price: Optional[Decimal] = None
    grade: Optional[str] = None
    is_promoted: Optional[bool] = None
    seller_discount_percent: Optional[Decimal] = None
    winner_confirmation_timeout: Optional[int] = None
    payment_timeout: Optional[int] = None
    weight_in_kg: Optional[Decimal] = 1.0
    farming_type: Optional[str] = None
    pickup_name: Optional[str] = None
    pickup_country: Optional[str] = None
    pickup_state: Optional[str] = None
    pickup_district: Optional[str] = None
    pickup_village: Optional[str] = None
    pickup_pincode: Optional[str] = None
    buy_now_price: Optional[Decimal] = None
    pickup_address_id: Optional[UUID] = None
    pickup_lat: Optional[float] = None
    pickup_lng: Optional[float] = None
    status: Optional[str] = None

    @model_validator(mode='before')
    @classmethod
    def convert_empty_to_none(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Fields that are required strings should not be converted to None
            # In Update, they are optional, but we still prefer "" over None if sent
            required_strings = {
                'pickup_name', 'pickup_state', 'pickup_district', 
                'pickup_village', 'pickup_pincode', 'farming_type', 'title'
            }
            for k, v in data.items():
                if v == "" and k not in required_strings:
                    data[k] = None
        return data


class Listing(ListingBase):
    id: UUID
    seller_id: Optional[UUID] = None
    seller_user_id: int
    status: str
    buyer_id: Optional[int] = None
    sold_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None
    stopped_at: Optional[datetime] = None
    is_wishlisted: Optional[bool] = False
    participation_fee_paid: Optional[bool] = False
    participation_fee_reward_credited: Optional[bool] = False
    bids_count: Optional[int] = 0
    is_verified: Optional[bool] = False
    created_at: datetime
    updated_at: Optional[datetime]
    product: Optional[Product]
    category: Optional[CategoryRead] = Field(default=None, exclude=True)
    winner: Optional[ListingWinner] = None
    listing_orders: Optional[List[ListingOrderDetail]] = None
    seller: Optional[SellerInfo] = None
    platform_margin_percent: Optional[Decimal] = 0
    buyer_visible_discount_percent: Optional[Decimal] = 0
    distance_km: Optional[float] = None

    model_config = {
        "from_attributes": True
    }

class ListingGrid(Listing):
    listing_orders: Optional[Any] = Field(default=None, exclude=True) # Exclude orders to prevent N+1 lazy load
    seller: Optional[Any] = Field(default=None, exclude=True)
    winner: Optional[Any] = Field(default=None, exclude=True)
    min_bid_increment: Optional[Any] = Field(default=None, exclude=True)
    participation_fee_percent: Optional[Any] = Field(default=None, exclude=True)
    participation_fee_paid: Optional[Any] = Field(default=None, exclude=True)
    participation_fee_reward_credited: Optional[Any] = Field(default=None, exclude=True)
    buy_now_price: Optional[Any] = Field(default=None, exclude=True)
    weight_in_kg: Optional[Any] = Field(default=None, exclude=True)
    winner_confirmation_timeout: Optional[Any] = Field(default=None, exclude=True)
    payment_timeout: Optional[Any] = Field(default=None, exclude=True)
    is_promoted: Optional[Any] = Field(default=None, exclude=True)
    is_wishlisted: Optional[Any] = Field(default=None, exclude=True)
    platform_margin_percent: Optional[Any] = Field(default=None, exclude=True)
    buyer_visible_discount_percent: Optional[Any] = Field(default=None, exclude=True)
    seller_discount_percent: Optional[Any] = Field(default=None, exclude=True)
    distance_km: Optional[Any] = Field(default=None, exclude=True)
    created_at: Optional[Any] = Field(default=None, exclude=True)
    updated_at: Optional[Any] = Field(default=None, exclude=True)
    category_id: Optional[Any] = Field(default=None, exclude=True)
    product_id: Optional[Any] = Field(default=None, exclude=True)
    seller_id: Optional[Any] = Field(default=None, exclude=True)
    seller_user_id: Optional[Any] = Field(default=None, exclude=True)
    buyer_id: Optional[Any] = Field(default=None, exclude=True)
    pickup_name: Optional[Any] = Field(default=None, exclude=True)
    pickup_country: Optional[Any] = Field(default=None, exclude=True)
    pickup_state: Optional[Any] = Field(default=None, exclude=True)
    pickup_pincode: Optional[Any] = Field(default=None, exclude=True)
    pickup_address_id: Optional[Any] = Field(default=None, exclude=True)
    pickup_address: Optional[Any] = Field(default=None, exclude=True)
    pickup_lat: Optional[Any] = Field(default=None, exclude=True)
    pickup_lng: Optional[Any] = Field(default=None, exclude=True)
    state: Optional[Any] = Field(default=None, exclude=True)

class BidBase(BaseModel):
    listing_id: Optional[UUID] = None
    amount: Decimal
    auto_accept: Optional[bool] = False

class BidCreate(BidBase):
    pass

class Bid(BidBase):
    id: UUID
    bidder_id: int
    bidder_username: Optional[str] = None
    timestamp: datetime
    auto_accept: bool = False
    bidder_credit_score: Optional[CreditScoreRead] = None

    model_config = {
        "from_attributes": True
    }
