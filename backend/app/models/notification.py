from sqlalchemy import Column, ForeignKey, DateTime, String, Boolean, Integer
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from app.db.session import Base

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    recipient_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    message = Column(String, nullable=False)
    type = Column(String, default="GENERAL") # WINNER_NOTIFICATION, STATUS_UPDATE, etc.
    link = Column(String, nullable=True) # Optional link to a page (e.g. product detail)
    payload = Column(JSONB, server_default='{}') # Contextual routing data
    is_read = Column(Boolean, default=False)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    recipient = relationship("User", back_populates="notifications")

    def __repr__(self):
        return f"<Notification(recipient_id='{self.recipient_id}', message='{self.message[:20]}')>"
