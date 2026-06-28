from pydantic import BaseModel, field_validator
from typing import List, Optional, Generic, TypeVar
from datetime import datetime

from uuid import UUID
from decimal import Decimal

T = TypeVar('T')

class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    size: int
    pages: int

class AdminStats(BaseModel):
    total_farmers: int
    profile_completed: int
    pending_kyc: int
    verified_farmers: int
    bank_verified_farmers: int
    rejected_applications: int
    total_buyers: int
    pending_buyer_kyc: int
    verified_buyers: int
    rejected_buyer_applications: int
    total_sellers: int
    pending_seller_kyc: int
    verified_sellers: int
    bank_verified_sellers: int
    rejected_seller_applications: int
    fraud_alerts: int
    premium_requests: int
    total_revenue: float
    net_margins: float
    total_platform_fees: float
    total_taxes_collected: float
    total_transporters: int
    pending_transporter_kyc: int
    verified_transporters: int
    rejected_transporter_applications: int
    total_orders: int
    active_listings: int
    open_disputes: int
    delayed_deliveries: int
    revenue_today: float
    revenue_week: float
    revenue_month: float
    revenue_chart: List[dict]
    recent_activities: List[dict]
    regional_performance: List[dict]

class TransporterSummary(BaseModel):
    id: int
    full_name: Optional[str] = "N/A"
    mobile_number: Optional[str] = "N/A"
    profile_status: str # Using kyc_status as profile_status
    id_verified: bool # is_verifyied
    created_at: datetime
    updated_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None


class FarmerSummary(BaseModel):
    id: UUID
    full_name: Optional[str] = "N/A"
    mobile_number: Optional[str] = "N/A"
    profile_status: str
    kyc_tier: str
    bank_verified: bool = False
    created_at: datetime
    updated_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None


class BuyerSummary(BaseModel):
    id: UUID
    full_name: Optional[str] = "N/A"
    mobile_number: Optional[str] = "N/A"
    profile_status: str
    id_verified: bool
    created_at: datetime
    updated_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None
    total_platform_margin: Optional[Decimal] = Decimal("0.0")


class SellerSummary(BaseModel):
    id: UUID
    full_name: Optional[str] = "N/A"
    mobile_number: Optional[str] = "N/A"
    profile_status: str
    id_verified: bool
    bank_verified: bool = False
    created_at: datetime
    updated_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None


class KycActionRequest(BaseModel):
    reason: Optional[str] = None

class AdminAuditLogResponse(BaseModel):
    id: int
    admin_id: int
    action_type: str
    farmer_id: Optional[int] = None
    buyer_id: Optional[UUID] = None
    timestamp: datetime
    ip_address: Optional[str]
    old_value: Optional[str]
    new_value: Optional[str]
    reason: Optional[str]

    model_config = {
        "from_attributes": True
    }

class ParticipationFeeRevenue(BaseModel):
    farmer_name: str
    buyer_username: str
    buyer_full_name: Optional[str]
    created_at: datetime
    listing_title: str
    product_name: str
    amount: float
    transaction_id: Optional[str]
    status: str

class CommissionFeeRevenue(BaseModel):
    farmer_name: str
    type: str # AUCTION or DIRECT BUY
    product_name: str
    amount: float
    buyer_name: str
    created_at: datetime
    transaction_id: Optional[str]

class TaxRevenue(BaseModel):
    buyer_name: str
    product_name: str
    platform_fee: float
    platform_gst: float
    logistics_gst: float
    total_tax_amount: float
    created_at: datetime
    transaction_id: Optional[str]

class RevenueResponse(BaseModel):
    participation_fees: List[ParticipationFeeRevenue]
    commission_fees: List[CommissionFeeRevenue]
    tax_records: List[TaxRevenue]
    total_participation: float
    total_commission: float
    total_platform_fees: float
    total_taxes_collected: float
    total_revenue: float
    net_margins: float

class ListingFeeUpdate(BaseModel):
    participation_fee_percent: Optional[Decimal] = None
    commission_percent: Optional[Decimal] = None
    winner_confirmation_timeout: Optional[int] = None
    payment_timeout: Optional[int] = None

class AdminOrderSummary(BaseModel):
    id: UUID
    order_date: datetime
    buyer_name: str
    seller_name: str
    transporter_name: Optional[str] = None
    total_amount: Decimal
    status: str
    has_active_dispute: bool = False
    active_dispute_id: Optional[UUID] = None
