from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, DECIMAL
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
import uuid
from app.db.session import Base

class ParticipationFee(Base):
    __tablename__ = "participation_fees"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    listing_id = Column(UUID(as_uuid=True), ForeignKey("listings.id"), nullable=False)
    buyer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    amount = Column(DECIMAL(12, 2), nullable=False)
    
    # PENDING, PAID, FAILED
    status = Column(String, default="PAID") # Simplified for now, assuming immediate success
    
    transaction_id = Column(String, nullable=True)
    reward_credited = Column(DECIMAL(1, 0), default=0) # Use DECIMAL(1,0) as Boolean alternative if needed, but Boolean is standard.
    # Actually, SQLAlchemy Boolean is usually fine.
    # I'll use SQLALchemy Boolean.
    from sqlalchemy import Boolean
    reward_credited = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    listing = relationship("Listing", backref="participation_fees")
    buyer = relationship("User", backref="participation_fee_payments")

    def __repr__(self):
        return f"<ParticipationFee(listing_id='{self.listing_id}', buyer_id='{self.buyer_id}', amount='{self.amount}')>"
