from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy.orm import relationship
from app.db.session import Base

from sqlalchemy.dialects.postgresql import JSONB

class CreditScoreAuditLog(Base):
    __tablename__ = "credit_score_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    old_score = Column(Integer, nullable=False)
    new_score = Column(Integer, nullable=False)
    reason = Column(String, nullable=False) # E.g., "Order Delivered", "Late Payment"
    factors = Column(JSONB, server_default='{}') # Detailed score adjustments
    reference_id = Column(String, nullable=True) # Linked order_id or transaction_id
    timestamp = Column(DateTime(timezone=True), server_default=func.now())

    # Relationship
    user = relationship("User")

    def __repr__(self):
        return f"<CreditScoreAuditLog(user_id={self.user_id}, old={self.old_score}, new={self.new_score}, reason='{self.reason}')>"
