from sqlalchemy import Column, String, Float, ForeignKey, Boolean, DateTime, Text, Integer
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
import uuid
from app.db.session import Base
# pyrefly: ignore [missing-import]
class Address(Base):
    __tablename__ = "addresses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    role = Column(String, nullable=False)  # 'buyer', 'seller', 'farmer'
    
    label = Column(String, nullable=True)  # e.g., 'Home', 'Office', 'Warehouse'
    district = Column(String, nullable=True)
    state = Column(String, nullable=True)
    pincode = Column(String, nullable=True)
    metadata_ = Column(JSONB, server_default='{}') # Hybrid fields (house_no, street, village, etc)
    
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    place_id = Column(String, nullable=True)
    
    is_default = Column(Boolean, default=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationship
    user = relationship("User", backref="addresses")

    def __repr__(self):
        city = self.metadata_.get("city", "") if self.metadata_ else ""
        return f"<Address(label='{self.label}', city='{city}')>"
        
    @property
    def house_no(self):
        return self.metadata_.get("house_no") if self.metadata_ else None
        
    @property
    def street(self):
        return self.metadata_.get("street") if self.metadata_ else None
        
    @property
    def landmark(self):
        return self.metadata_.get("landmark") if self.metadata_ else None
        
    @property
    def area(self):
        return self.metadata_.get("area") if self.metadata_ else None
        
    @property
    def city(self):
        return self.metadata_.get("city") if self.metadata_ else None
