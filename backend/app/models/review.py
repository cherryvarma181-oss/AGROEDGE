from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime, CheckConstraint, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from app.db.session import Base

class Review(Base):
    __tablename__ = "reviews"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id = Column(UUID(as_uuid=True), ForeignKey("orders.id"), nullable=False)
    reviewer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    reviewee_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    transporter_id = Column(Integer, ForeignKey("transporter_profiles.id"), nullable=True)
    rating = Column(Integer, nullable=False)
    metrics = Column(JSONB, server_default='{}') # Multi-dimensional ratings (quality, speed)
    review_text = Column(Text, nullable=True)
    is_flagged = Column(Integer, default=0) # 0 for fine, 1 for flagged
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Constraints
    __table_args__ = (
        CheckConstraint('rating >= 1 AND rating <= 5', name='check_rating_range'),
        UniqueConstraint('order_id', 'reviewer_id', 'reviewee_id', name='uq_order_reviewer_reviewee'),
    )

    # Relationships
    order = relationship("Order", backref="order_reviews")
    reviewer = relationship("User", foreign_keys=[reviewer_id], back_populates="reviews_given")
    reviewee = relationship("User", foreign_keys=[reviewee_id], back_populates="reviews_received")
    transporter = relationship("TransporterProfile", backref="reviews")

    def __repr__(self):
        return f"<Review(id='{self.id}', order_id='{self.order_id}', rating={self.rating})>"
