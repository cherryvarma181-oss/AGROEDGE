from sqlalchemy import Column, String, DECIMAL, ForeignKey, DateTime, Boolean, Integer
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from app.db.session import Base

class CategoryRule(Base):
    __tablename__ = "category_rules"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    category_id = Column(UUID(as_uuid=True), ForeignKey("categories.id"), unique=True, nullable=False)
    name = Column(String, nullable=False) # Copied or referenced from Category
    max_price_percentage = Column(DECIMAL(5, 2), default=30.00) # e.g., 30%, 40%, 50%
    
    # Relationships
    category = relationship("Category")

    def __repr__(self):
        return f"<CategoryRule(category_id='{self.category_id}', limit='{self.max_price_percentage}%')>"

class Promotion(Base):
    __tablename__ = "promotions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    listing_id = Column(UUID(as_uuid=True), ForeignKey("listings.id"), nullable=False)
    seller_discount_percent = Column(DECIMAL(5, 2), default=0.00) # What the seller gives
    platform_margin_percent = Column(DECIMAL(5, 2), default=0.00) # What the platform takes from that discount
    # Buyer Discount = seller_discount_percent - platform_margin_percent
    
    conditions = Column(JSONB, server_default='{}') # Dynamic rules for promo (min_order, max_discount)
    start_time = Column(DateTime(timezone=True), nullable=False)
    end_time = Column(DateTime(timezone=True), nullable=False)
    is_active = Column(Boolean, default=True)
    
    # Relationships
    listing = relationship("Listing")

    def __repr__(self):
        return f"<Promotion(listing_id='{self.listing_id}', is_active={self.is_active})>"

class MarketPrice(Base):
    __tablename__ = "market_prices"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    crop_name = Column(String, nullable=False)
    market_price = Column(DECIMAL(12, 2), nullable=False)
    location = Column(String, nullable=False) # Could be state/district
    sources = Column(JSONB, server_default='[]') # Array of APIs/URLs scraped from
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    def __repr__(self):
        return f"<MarketPrice(crop='{self.crop_name}', price={self.market_price}, location='{self.location}')>"
