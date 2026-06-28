from pydantic import BaseModel, UUID4, Field
from typing import Optional, List
from datetime import datetime
from app.models.delivery import DeliveryStatus, DispatchStage

class DeliveryBase(BaseModel):
    order_id: UUID4
    transporter_id: Optional[int] = None

class DeliveryCreate(DeliveryBase):
    pass

class DeliveryStatusLogResponse(BaseModel):
    status: DeliveryStatus
    timestamp: datetime

    class Config:
        from_attributes = True

class DeliveryStatusUpdate(BaseModel):
    status: DeliveryStatus
    delivery_proof_url: Optional[str] = None
    remarks: Optional[str] = None
    otp_at_delivery: Optional[str] = None
    dispatch_stage: Optional[DispatchStage] = None

class OrderSummaryForDelivery(BaseModel):
    """Nested order info for the transporter jobs view."""
    id: UUID4
    quantity: Optional[float] = None
    total_price: Optional[float] = None
    delivery_fee: Optional[float] = None
    status: Optional[str] = None
    # Product / Listing
    product_name: Optional[str] = None
    listing_title: Optional[str] = None
    # Seller / Farmer info
    seller_name: Optional[str] = None
    seller_mobile: Optional[str] = None
    # Buyer info
    buyer_name: Optional[str] = None
    buyer_mobile: Optional[str] = None
    # Locations
    pickup_address: Optional[str] = None
    dropoff_address: Optional[str] = None

    class Config:
        from_attributes = True

class DeliveryResponse(DeliveryBase):
    id: UUID4
    status: DeliveryStatus
    delivery_proof_url: Optional[str] = None
    remarks: Optional[str] = None
    otp_at_delivery: Optional[str] = None
    actual_pickup_time: Optional[datetime] = None
    actual_delivery_time: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    # Hybrid Dispatch Fields
    dispatch_stage: DispatchStage
    stage_expires_at: Optional[datetime] = None
    candidate_transporters: Optional[list] = Field(default=[], exclude=True)
    transporter_id: Optional[int] = Field(None, exclude=True)
    
    # Geolocation
    pickup_lat: Optional[float] = None
    pickup_lng: Optional[float] = None
    dropoff_lat: Optional[float] = None
    dropoff_lng: Optional[float] = None
    last_transporter_lat: Optional[float] = None
    last_transporter_lng: Optional[float] = None
    
    # Pricing
    estimated_price: Optional[float] = None
    winning_bid_id: Optional[str] = None
    
    # Nested transporter info
    transporter: Optional[dict] = None
    
    # Enriched order info
    order_details: Optional[OrderSummaryForDelivery] = None
    
    # Timeline logs
    status_logs: Optional[List[DeliveryStatusLogResponse]] = Field(default=[], exclude=True)

    class Config:
        from_attributes = True


# ===== Bidding Schemas =====

class BidSubmit(BaseModel):
    amount: float
    message: Optional[str] = None

class BidResponse(BaseModel):
    id: UUID4
    delivery_id: UUID4
    transporter_id: int
    amount: float
    message: Optional[str] = None
    status: str
    is_winner: bool = False
    created_at: datetime
    # Enriched transporter info
    transporter_name: Optional[str] = None
    transporter_rating: Optional[float] = None
    transporter_trips: Optional[int] = None
    transporter_vehicle: Optional[str] = None

    class Config:
        from_attributes = True


# ===== GPS Tracking Schemas =====

class LocationUpdate(BaseModel):
    lat: float
    lng: float
    heading: Optional[float] = None

class TrackingResponse(BaseModel):
    delivery_id: UUID4
    transporter_lat: Optional[float] = None
    transporter_lng: Optional[float] = None
    pickup_lat: Optional[float] = None
    pickup_lng: Optional[float] = None
    dropoff_lat: Optional[float] = None
    dropoff_lng: Optional[float] = None
    status: DeliveryStatus
    dispatch_stage: DispatchStage
    transporter_name: Optional[str] = None
    pickup_name: Optional[str] = None
    dropoff_name: Optional[str] = None
    updated_at: Optional[datetime] = None
    estimated_distance: Optional[str] = None
    estimated_duration: Optional[str] = None
    google_directions: Optional[dict] = None # Encoded polyline or raw directions data
    # Enriched fields for premium UI
    transporter_mobile: Optional[str] = None
    transporter_vehicle_number: Optional[str] = None
    transporter_vehicle_type: Optional[str] = None
    heading: Optional[float] = 0.0
    pickup_address: Optional[str] = None
    dropoff_address: Optional[str] = None
    product_name: Optional[str] = None
    order_quantity: Optional[float] = None
    cargo_weight_kg: Optional[float] = None
    vehicle_capacity_kg: Optional[float] = None
    remaining_capacity_kg: Optional[float] = None
