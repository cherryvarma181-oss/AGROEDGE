from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, DECIMAL, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from app.db.session import Base

class AuctionWinner(Base):
    __tablename__ = "auction_winners"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    listing_id = Column(UUID(as_uuid=True), ForeignKey("listings.id"), nullable=False, index=True)
    buyer_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    rank = Column(Integer, default=1) # 1 for highest, 2 for second, etc.
    bid_amount = Column(DECIMAL(12, 2), nullable=False)
    auto_accept = Column(Boolean, default=False)
    
    # AWAITING_SELLER_REQUEST, PENDING, CONFIRMED, EXPIRED, DECLINED
    status = Column(String, default="AWAITING_SELLER_REQUEST", index=True)
    metadata_ = Column(JSONB, server_default='{}') # Accepted custom bid conditions
    
    confirmation_deadline = Column(DateTime(timezone=True), nullable=True)
    confirmed_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    listing = relationship("Listing", backref="winners")
    buyer = relationship("User", backref="wins")

    def __repr__(self):
        return f"<AuctionWinner(listing_id='{self.listing_id}', buyer_id='{self.buyer_id}', rank={self.rank}, status='{self.status}')>"
