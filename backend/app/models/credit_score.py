from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy.orm import relationship
from app.db.session import Base

class CreditScore(Base):
    __tablename__ = "credit_scores"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    score = Column(Integer, default=100) # Range 0-100
    level = Column(String, default="Excellent") # At Risk, Trusted, Excellent
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationship
    user = relationship("User", backref="credit_score_record")

    def __repr__(self):
        return f"<CreditScore(user_id={self.user_id}, score={self.score}, level='{self.level}')>"
