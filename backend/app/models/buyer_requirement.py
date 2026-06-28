from sqlalchemy import Column, String, Integer, DateTime, DECIMAL, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.sql import func
import uuid
import enum
from app.db.session import Base

class RequirementStatus(str, enum.Enum):
    PENDING = "PENDING"
    MATCHED = "MATCHED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"

class BuyerRequirement(Base):
    __tablename__ = "buyer_requirements"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    buyer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    crop_name = Column(String, nullable=False)
    quantity = Column(DECIMAL(12, 2), nullable=False)
    unit = Column(String, nullable=False)
    grade = Column(String, nullable=True)
    min_price = Column(DECIMAL(12, 2), nullable=True)
    max_price = Column(DECIMAL(12, 2), nullable=True)
    delivery_location = Column(String, nullable=True)
    required_date = Column(DateTime(timezone=True), nullable=True)
    specifications = Column(JSONB, server_default='{}')
    status = Column(String, default=RequirementStatus.PENDING)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    buyer = relationship("User", foreign_keys=[buyer_id])

    def __repr__(self):
        return f"<BuyerRequirement(crop='{self.crop_name}', qty='{self.quantity} {self.unit}')>"
