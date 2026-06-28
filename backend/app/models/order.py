from sqlalchemy import Column, Integer, String, DECIMAL, ForeignKey, DateTime, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from app.db.session import Base

class Order(Base):
    __tablename__ = "orders"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    listing_id = Column(UUID(as_uuid=True), ForeignKey("listings.id"), nullable=False, index=True)
    buyer_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    quantity = Column(DECIMAL(12, 2), nullable=False)
    unit_price = Column(DECIMAL(12, 2), nullable=False)
    total_price = Column(DECIMAL(12, 2), nullable=False) # Product subtotal
    delivery_fee = Column(DECIMAL(12, 2), nullable=True, default=0.00)
    total_amount = Column(DECIMAL(12, 2), nullable=True) # Product + Delivery
    platform_fee = Column(DECIMAL(12, 2), default=0.00)
    platform_gst = Column(DECIMAL(12, 2), default=0.00)
    logistics_gst = Column(DECIMAL(12, 2), default=0.00)
    tax_breakdown = Column(JSONB, server_default='{}') # Detailed tax logic
    status = Column(String, default="PENDING", index=True) # PENDING, PAID, SHIPPED, DELIVERED, CANCELLED
    delivery_method = Column(String, default="DELIVERY") # DELIVERY, PICKUP
    razorpay_order_id = Column(String, nullable=True)
    
    order_snapshot = Column(JSONB, server_default='{}') # Immutability snapshot at checkout
    
    # New Standardized Addresses
    pickup_address_id = Column(UUID(as_uuid=True), ForeignKey("addresses.id"), nullable=True)
    delivery_address_id = Column(UUID(as_uuid=True), ForeignKey("addresses.id"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Delivery Address Snapshot (Important for order history immutability)
    delivery_name = Column(String, nullable=True)
    delivery_mobile = Column(String, nullable=True)
    delivery_country = Column(String, default="India")
    delivery_state = Column(String, nullable=True)
    delivery_district = Column(String, nullable=True)
    delivery_village = Column(String, nullable=True)
    delivery_pincode = Column(String, nullable=True)
    delivery_address = Column(String, nullable=True)
    delivery_latitude = Column(DECIMAL(10, 8), nullable=True)
    delivery_longitude = Column(DECIMAL(11, 8), nullable=True)

    # Relationships
    listing = relationship("Listing", back_populates="orders")
    buyer = relationship("User", backref="orders")
    delivery = relationship("Delivery", back_populates="order", uselist=False)
    pickup_address = relationship("Address", foreign_keys=[pickup_address_id])
    delivery_address_rel = relationship("Address", foreign_keys=[delivery_address_id])

    @property
    def buyer_username(self):
        return self.buyer.username if self.buyer else None

    @property
    def buyer_full_name(self):
        return self.buyer.full_name if self.buyer else "Buyer"

    @property
    def buyer_mobile(self):
        return self.buyer.mobile_number if self.buyer else "N/A"

    _is_reviewed_override = None
    _is_transporter_reviewed_override = None

    @property
    def is_reviewed(self):
        if self._is_reviewed_override is not None:
            return self._is_reviewed_override
        return any(r.reviewer_id == self.buyer_id for r in getattr(self, 'order_reviews', []))

    @is_reviewed.setter
    def is_reviewed(self, value):
        self._is_reviewed_override = value

    @property
    def is_transporter_reviewed(self):
        if self._is_transporter_reviewed_override is not None:
            return self._is_transporter_reviewed_override
        return any(r.reviewer_id == self.buyer_id and r.transporter_id is not None for r in getattr(self, 'order_reviews', []))

    @is_transporter_reviewed.setter
    def is_transporter_reviewed(self, value):
        self._is_transporter_reviewed_override = value

    def __repr__(self):
        return f"<Order(id='{self.id}', listing_id='{self.listing_id}', amount='{self.total_price}')>"
