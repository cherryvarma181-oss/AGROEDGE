from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import uuid
from app.db.session import Base

class TransporterBid(Base):
    __tablename__ = "transporter_bids"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    delivery_id = Column(UUID(as_uuid=True), ForeignKey("deliveries.id"), nullable=False)
    transporter_id = Column(Integer, ForeignKey("transporter_profiles.id"), nullable=False)
    
    amount = Column(Float, nullable=False)
    message = Column(String, nullable=True)
    metadata_ = Column(JSONB, server_default='{}') # Custom bid conditions
    
    status = Column(String, default="PENDING") # PENDING, ACCEPTED, REJECTED
    is_winner = Column(Boolean, default=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    delivery = relationship("Delivery", backref="transporter_bids")
    transporter = relationship("TransporterProfile", backref="bids")
