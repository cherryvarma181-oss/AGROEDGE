from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from uuid import UUID
from decimal import Decimal

# --- App Settings ---
class AppSettingBase(BaseModel):
    key: str
    value: str
    description: Optional[str] = None

class AppSettingResponse(AppSettingBase):
    pass

class AppSettingUpdate(BaseModel):
    value: str

# --- Auction Winners ---
class AuctionWinnerBase(BaseModel):
    listing_id: UUID
    buyer_id: int
    rank: int
    bid_amount: Decimal
    status: str
    confirmation_deadline: Optional[datetime] = None
    confirmed_at: Optional[datetime] = None

class AuctionWinnerResponse(AuctionWinnerBase):
    id: UUID
    
    class Config:
        from_attributes = True

# --- Participation Fees ---
class ParticipationFeeBase(BaseModel):
    listing_id: UUID
    amount: Decimal

class ParticipationFeeResponse(ParticipationFeeBase):
    id: UUID
    buyer_id: int
    status: str
    transaction_id: Optional[str] = None
    reward_credited: bool = False
    razorpay_key_id: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

# --- Tiered Bids ---
class BidSimple(BaseModel):
    amount: Decimal
    bidder_username: str
    timestamp: datetime

class CategorizedBidsResponse(BaseModel):
    base_price: Decimal
    above_base_price: List[BidSimple]
    below_base_price: List[BidSimple]
