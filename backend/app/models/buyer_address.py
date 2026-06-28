from sqlalchemy import Column, String, Float, ForeignKey, Boolean, DateTime, Text, Integer
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.sql import func
import uuid
from app.db.session import Base

class BuyerAddress(Base):
    __tablename__ = "buyer_addresses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    buyer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=True) # e.g. "Work", "Home"
    first_name = Column(String, nullable=False)
    last_name = Column(String, nullable=False)
    mobile_number = Column(String, nullable=False)
    district = Column(String, nullable=False)
    state = Column(String, nullable=False)
    pincode = Column(String, nullable=False)
    country = Column(String, default="India")
    metadata_ = Column(JSONB, server_default='{}') # Hybrid fields (address, village, etc)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    @property
    def address(self):
        return self.metadata_.get("address") if self.metadata_ else None
        
    @property
    def village(self):
        return self.metadata_.get("village") if self.metadata_ else None
