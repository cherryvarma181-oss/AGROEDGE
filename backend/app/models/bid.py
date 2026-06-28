from sqlalchemy import Column, ForeignKey, DateTime, DECIMAL, Integer, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from app.db.session import Base

class Bid(Base):
    __tablename__ = "bids"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    listing_id = Column(UUID(as_uuid=True), ForeignKey("listings.id"), nullable=False, index=True)
    bidder_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    amount = Column(DECIMAL(12, 2), nullable=False)
    auto_accept = Column(Boolean, default=False)
    metadata_ = Column(JSONB, server_default='{}') # Custom bid conditions
    timestamp = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    listing = relationship("Listing", back_populates="bids")
    bidder = relationship("User", back_populates="bids")

    @property
    def bidder_credit_score(self):
        return self.bidder.credit_score if self.bidder else None

    def __repr__(self):
        return f"<Bid(amount='{self.amount}', timestamp='{self.timestamp}')>"
