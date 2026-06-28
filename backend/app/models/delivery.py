from sqlalchemy import Column, String, Float, ForeignKey, DateTime, Enum, JSON, Integer
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import enum
from app.db.session import Base

class DeliveryStatus(str, enum.Enum):
    PENDING = "PENDING"
    TRANSPORTER_ASSIGNED = "TRANSPORTER_ASSIGNED"
    GOING_TO_PICKUP = "GOING_TO_PICKUP"
    ARRIVED_AT_PICKUP = "ARRIVED_AT_PICKUP"
    PACKED = "PACKED"
    PICKUP_COMPLETED = "PICKUP_COMPLETED"
    OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY"
    DELIVERED = "DELIVERED"
    CONFIRMED = "CONFIRMED"
    # Backward compatibility
    PICKED_UP = "PICKED_UP"
    IN_TRANSIT = "IN_TRANSIT"

class DispatchStage(str, enum.Enum):
    AUTO_ASSIGN = "AUTO_ASSIGN"
    BROADCAST = "BROADCAST"
    BIDDING = "BIDDING"
    ASSIGNED = "ASSIGNED"
    EXPIRED = "EXPIRED"
    CANCELLED = "CANCELLED"

class Delivery(Base):
    __tablename__ = "deliveries"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id = Column(UUID(as_uuid=True), ForeignKey("orders.id"), nullable=False, index=True)
    transporter_id = Column(Integer, ForeignKey("transporter_profiles.id"), nullable=True, index=True)
    
    status = Column(Enum(DeliveryStatus), default=DeliveryStatus.PENDING, index=True)
    
    # Hybrid Dispatch Fields
    dispatch_stage = Column(Enum(DispatchStage), default=DispatchStage.AUTO_ASSIGN)
    stage_expires_at = Column(DateTime(timezone=True), nullable=True)
    candidate_transporters = Column(JSONB, server_default='[]') # List of transporter_profile.id
    excluded_transporters = Column(JSONB, server_default='[]')  # List of IDs who rejected/timed out
    
    tracking_history = Column(JSONB, server_default='[]') # Array of events [{status, timestamp, location}]
    
    # Pickup & Dropoff Coordinates
    pickup_lat = Column(Float, nullable=True)
    pickup_lng = Column(Float, nullable=True)
    dropoff_lat = Column(Float, nullable=True)
    dropoff_lng = Column(Float, nullable=True)
    
    # Live Transporter Tracking
    last_transporter_lat = Column(Float, nullable=True)
    last_transporter_lng = Column(Float, nullable=True)
    
    # Pricing
    estimated_price = Column(Float, nullable=True)  # Offered transport fee
    winning_bid_id = Column(String, nullable=True)  # UUID of accepted bid (Stage 3)
    
    delivery_proof_url = Column(String, nullable=True)
    otp_at_delivery = Column(String, nullable=True)
    remarks = Column(String, nullable=True)
    
    actual_pickup_time = Column(DateTime(timezone=True), nullable=True)
    actual_delivery_time = Column(DateTime(timezone=True), nullable=True)
    estimated_eta = Column(DateTime(timezone=True), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    order = relationship("Order", back_populates="delivery")
    transporter = relationship("TransporterProfile", back_populates="deliveries")

class TransporterLocation(Base):
    __tablename__ = "transporter_locations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transporter_id = Column(Integer, ForeignKey("transporter_profiles.id"), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class DeliveryStatusLog(Base):
    __tablename__ = "delivery_status_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    delivery_id = Column(UUID(as_uuid=True), ForeignKey("deliveries.id"), nullable=False, index=True)
    status = Column(Enum(DeliveryStatus), nullable=False)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    
    delivery = relationship("Delivery", backref="status_logs")
