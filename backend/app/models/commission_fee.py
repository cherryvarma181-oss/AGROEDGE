from sqlalchemy import Column, String, Integer, DECIMAL, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID
import uuid
from app.db.session import Base

class CommissionFee(Base):
    __tablename__ = "commission_fees"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    listing_id = Column(UUID(as_uuid=True), ForeignKey("listings.id"), nullable=False)
    order_id = Column(UUID(as_uuid=True), ForeignKey("orders.id"), nullable=False, unique=True)
    seller_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    amount = Column(DECIMAL(12, 2), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    listing = relationship("Listing", backref="commission_fees")
    order = relationship("Order", backref="commission_fee")
    seller = relationship("User", backref="commission_fees")

    def __repr__(self):
        return f"<CommissionFee(id='{self.id}', order_id='{self.order_id}', amount='{self.amount}')>"
