from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime
from decimal import Decimal
from app.schemas.credit_score import CreditScoreRead
from app.schemas.address import AddressResponse

class OrderBase(BaseModel):
    listing_id: UUID
    quantity: Decimal

class OrderCreate(OrderBase):
    address_id: Optional[UUID] = None  # Legacy support
    delivery_address_id: Optional[UUID] = None
    delivery_method: Optional[str] = "DELIVERY"

class OrderUpdate(BaseModel):
    status: Optional[str] = None

class Order(OrderBase):
    id: UUID
    buyer_id: int
    unit_price: Decimal
    total_price: Decimal
    delivery_fee: Optional[Decimal] = Decimal("0.0")
    total_amount: Optional[Decimal] = None
    status: str
    delivery_method: str
    delivery_name: Optional[str] = None
    delivery_address: Optional[str] = None
    delivery_address_id: Optional[UUID] = None
    pickup_address_id: Optional[UUID] = None
    delivery_address_rel: Optional[AddressResponse] = None
    pickup_address: Optional[AddressResponse] = None
    delivery_mobile: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime]
    buyer_credit_score: Optional[CreditScoreRead] = None

    class Config:
        from_attributes = True

class OrderResponse(Order):
    razorpay_order_id: Optional[str] = None
    razorpay_key_id: Optional[str] = None
    is_reviewed: bool = False
    is_transporter_reviewed: bool = False
    platform_fee_percent: Optional[float] = 1.0
    platform_gst_percent: Optional[float] = 18.0
    logistics_gst_percent: Optional[float] = 5.0
    is_transporter_assigned: Optional[bool] = False
    has_bidding_changes: Optional[bool] = False
    is_proforma: Optional[bool] = None

    # Buyer details
    buyer_full_name: Optional[str] = None
    buyer_username: Optional[str] = None
    buyer_mobile: Optional[str] = None
    buyer_state: Optional[str] = None
    buyer_pincode: Optional[str] = None

    # Seller details
    seller_full_name: Optional[str] = None
    seller_username: Optional[str] = None
    seller_mobile: Optional[str] = None
    seller_address: Optional[str] = None
    seller_village: Optional[str] = None
    seller_district: Optional[str] = None
    seller_state: Optional[str] = None
    seller_pincode: Optional[str] = None

    # Listing details
    listing_title: Optional[str] = None
    
    # Credit Note details (if order has a refunded dispute)
    credit_note_id: Optional[str] = None
    credit_note_amount: Optional[Decimal] = None
    credit_note_reason: Optional[str] = None
    credit_note_date: Optional[datetime] = None
