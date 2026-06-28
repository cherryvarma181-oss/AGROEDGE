from sqlalchemy import Column, String, Text, DECIMAL, Float, Enum, Integer, ForeignKey, DateTime, JSON, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
import enum
from app.db.session import Base

class TransactionModeEnum(str, enum.Enum):
    SELL = "SELL"
    BUY = "BUY"
    RENT = "RENT"
    LEASE = "LEASE"
    SHARED = "SHARED"
    CONTRACT = "CONTRACT"
    GIVEAWAY = "GIVEAWAY"

class PriceTypeEnum(str, enum.Enum):
    FIXED = "FIXED"
    AUCTION = "AUCTION"

class ListingStatusEnum(str, enum.Enum):
    PENDING = "PENDING"
    ACTIVE = "ACTIVE"
    SOLD = "SOLD"
    EXPIRED = "EXPIRED"
    REJECTED = "REJECTED"
    STOPPED = "STOPPED"
    SCHEDULED = "SCHEDULED"

class Listing(Base):
    __tablename__ = "listings"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    seller_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    seller_id = Column(UUID(as_uuid=True), nullable=True) # Legacy/Direct ID support
    category_id = Column(UUID(as_uuid=True), ForeignKey("categories.id"), nullable=True)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=True)
    
    # Custom names for manual entry ("Other")
    custom_category_name = Column(String, nullable=True)
    custom_sub_category_name = Column(String, nullable=True)
    custom_product_name = Column(String, nullable=True)
    
    # Scheduling & Auction timing
    scheduled_start_time = Column(DateTime(timezone=True), nullable=True) # When it goes LIVE
    auction_end_time = Column(DateTime(timezone=True), index=True, nullable=True) # Only for AUCTION type
    stopped_at = Column(DateTime(timezone=True), nullable=True) # Time when the auction was paused
    
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    transaction_mode = Column(String, default=TransactionModeEnum.SELL)
    price_type = Column(String, default=PriceTypeEnum.FIXED, index=True)
    
    base_price = Column(DECIMAL(12, 2), nullable=False)
    min_bid_increment = Column(DECIMAL(12, 2), default=0)
    quantity = Column(DECIMAL(12, 2), nullable=False)
    low_stock_threshold = Column(DECIMAL(12, 2), default=0)
    unit = Column(String, nullable=False)
    
    images = Column(JSONB, nullable=True) # List of image URLs
    video_url = Column(String, nullable=True) # URL of the short walkthrough video
    status = Column(String, default=ListingStatusEnum.PENDING, index=True)
    farming_type = Column(String, nullable=True) # Classification: Organic, Conventional, etc.
    specifications = Column(JSONB, server_default='{}') # Dynamic crop attributes
    is_exportable = Column(Boolean, default=False)
    
    # Purchase info (for FIXED price)
    buyer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    sold_at = Column(DateTime(timezone=True), nullable=True)
    
    # Regional info
    state = Column(String, nullable=True)
    district = Column(String, nullable=True)
    
    # Pickup location (Structured Address)
    pickup_name = Column(String, nullable=True) # e.g. "Ganesh Warehouse"
    pickup_country = Column(String, nullable=True, default="India")
    pickup_state = Column(String, nullable=True)
    pickup_district = Column(String, nullable=True)
    pickup_village = Column(String, nullable=True) # Area/Village
    pickup_pincode = Column(String, nullable=True)
    pickup_lat = Column(Float, index=True, nullable=True)
    pickup_lng = Column(Float, index=True, nullable=True)
    weight_in_kg = Column(Float, default=1.0)
    
    # New Standardized Address
    pickup_address_id = Column(UUID(as_uuid=True), ForeignKey("addresses.id"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Fees (Per-auction configuration)
    participation_fee_percent = Column(DECIMAL(5, 2),default=0.00) # % of base_price
    commission_percent = Column(DECIMAL(5, 2), nullable=True) # % of winning_bid

    # Dynamic Timeouts (Minutes)
    winner_confirmation_timeout = Column(Integer, nullable=True)
    payment_timeout = Column(Integer, nullable=True)

    # Pricing & Ranking (Production Update)
    market_price = Column(DECIMAL(12, 2), nullable=True)
    grade = Column(String, nullable=True) # A, B, C or custom
    is_promoted = Column(Boolean, default=False, index=True)
    seller_discount_percent = Column(DECIMAL(5, 2), default=0.00)
    
    # Internal Platform Logic
    platform_margin_percent = Column(DECIMAL(5, 2), default=0.00) # (Internal: Seller Discount - Buyer Discount)
    buyer_visible_discount_percent = Column(DECIMAL(5, 2), default=0.00) # What the buyer sees
    
    rejection_reason = Column(Text, nullable=True) # Feedback for rejection
    buy_now_price = Column(DECIMAL(12, 2), nullable=True)

    # Relationships
    product = relationship("Product", back_populates="listings")
    seller = relationship("User", back_populates="listings", foreign_keys=[seller_user_id])
    category = relationship("Category") # Added for direct category access
    bids = relationship("Bid", back_populates="listing", cascade="all, delete-orphan")
    buyer = relationship("User", foreign_keys=[buyer_id], back_populates="purchases")
    orders = relationship("Order", back_populates="listing", cascade="all, delete-orphan")
    pickup_address = relationship("Address")

    @property
    def listing_orders(self):
        return self.orders

    def __repr__(self):
        return f"<Listing(title='{self.title}', status='{self.status}')>"
