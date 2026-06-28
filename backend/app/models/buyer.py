from sqlalchemy import Column, String, Integer, Float, Boolean, ForeignKey, DateTime, DECIMAL, Enum, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID
import uuid
import enum
from app.db.session import Base
from decimal import Decimal
from app.config.encryption import encrypt_id, decrypt_id


class Buyer(Base):
    __tablename__ = "buyers"

    buyer_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    
    # Specific Buyer Fields
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    
    photo_verified = Column(Boolean, default=False)
    face_confidence = Column(String, nullable=True)
    profile_status = Column(String, default="Pending") # Pending, Completed, Rejected
    rejection_reason = Column(String, nullable=True)
    buyer_type = Column(String, nullable=True) # Retailer, Wholesaler, etc.
    
    # Reward tracking
    current_day_reward = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    last_reward_date = Column(DateTime, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    user = relationship("User", back_populates="buyer_profile")

    @property
    def credit_score(self):
        return self.user.credit_score if self.user else None

    @property
    def first_name(self):
        return self.user.first_name if self.user else None

    @property
    def last_name(self):
        return self.user.last_name if self.user else None

    @property
    def gender(self):
        return self.user.gender if self.user else None

    @property
    def state(self):
        return self.user.state if self.user else None

    @property
    def district(self):
        return self.user.district if self.user else None

    @property
    def pincode(self):
        return self.user.pincode if self.user else None

    @property
    def id_verified(self):
        return self.user.id_verified if self.user else False

    @property
    def country(self):
        return (self.user.address_metadata or {}).get("country", "India") if self.user else "India"

    @property
    def village(self):
        return (self.user.address_metadata or {}).get("village") if self.user else None

    @property
    def mobile_number(self):
        return self.user.mobile_number if self.user else None

    @property
    def photo_url(self):
        return self.user.photo_url if self.user else None

    @property
    def bank_name(self):
        return self.user.bank_name if self.user else None

    @property
    def bank_account_number(self):
        return self.user.bank_account_number if self.user else None

    @property
    def ifsc_code(self):
        return self.user.ifsc_code if self.user else None

    @property
    def bank_verified(self):
        return self.user.bank_verified if self.user else False

    @property
    def payout_enabled(self):
        return self.user.payout_enabled if self.user else False

    @property
    def middle_name(self):
        return self.user.middle_name if self.user else None

    @property
    def date_of_birth(self):
        return self.user.date_of_birth if self.user else None

    @property
    def education_level(self):
        return self.user.education_level if self.user else None

    @property
    def preferred_language(self):
        return self.user.preferred_language if self.user else None

    @property
    def id_type(self):
        return self.user.id_type if self.user else None

    @property
    def id_number(self):
        return self.user.id_number if self.user else None

    @property
    def id_document_url(self):
        return self.user.id_document_url if self.user else None

    @property
    def blank_check_url(self):
        return self.user.blank_check_url if self.user else None
