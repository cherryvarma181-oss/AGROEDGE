from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, ARRAY, ENUM, JSONB
from datetime import datetime
import uuid
from app.db.session import Base
from app.models.review import Review

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=True)
    is_phone_verified = Column(Boolean, default=False)
    mobile_number = Column(String, unique=True, index=True, nullable=True)
    email = Column(String, unique=True, index=True, nullable=True)
    hashed_password = Column(String, nullable=True)
    roles = Column(
        ARRAY(
            ENUM('buyer', 'seller', 'transporter', 'admin', 'farmer', 'superadmin', name='user_role', create_type=False)
        ),
        default=list
    )
    is_active = Column(Boolean, default=True)
    suspension_reason = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    farmer_profile = relationship("Farmer", back_populates="user", uselist=False)
    seller_profile = relationship("Seller", back_populates="user", uselist=False)
    buyer_profile = relationship("Buyer", back_populates="user", uselist=False)
    transporter_profile = relationship("TransporterProfile", back_populates="user", uselist=False)
    audit_logs = relationship("AdminAuditLog", back_populates="admin", foreign_keys="AdminAuditLog.admin_id")
    bids = relationship("Bid", back_populates="bidder")
    purchases = relationship("Listing", back_populates="buyer", foreign_keys="Listing.buyer_id")
    listings = relationship("Listing", back_populates="seller", foreign_keys="Listing.seller_user_id")
    notifications = relationship("Notification", back_populates="recipient")
    reviews_given = relationship("Review", foreign_keys="Review.reviewer_id", back_populates="reviewer")
    reviews_received = relationship("Review", foreign_keys="Review.reviewee_id", back_populates="reviewee")

    # ── Universal Identity ──
    first_name = Column(String, nullable=True)
    middle_name = Column(String, nullable=True)
    last_name = Column(String, nullable=True)
    gender = Column(String, nullable=True)
    date_of_birth = Column(DateTime, nullable=True)
    
    # ── Location ──
    state = Column(String, nullable=True)
    district = Column(String, nullable=True)
    pincode = Column(String, nullable=True)
    address_metadata = Column(JSONB, server_default='{}') # Hybrid fields (address, village, city, country)
    
    # ── Government ID / KYC ──
    photo_url = Column(String, nullable=True)
    id_type = Column(String, nullable=True)
    _id_number = Column("id_number", String, nullable=True)
    id_document_url = Column(String, nullable=True)
    id_verified = Column(Boolean, default=False)
    
    # ── Banking / Payout ──
    razorpay_account_id = Column(String, nullable=True)
    _bank_account_number = Column("bank_account_number", String, nullable=True)
    ifsc_code = Column(String, nullable=True)
    bank_name = Column(String, nullable=True)
    bank_verified = Column(Boolean, default=False)
    payout_enabled = Column(Boolean, default=False)
    blank_check_url = Column(String, nullable=True)
    
    # ── Additional Details ──
    education_level = Column(String, nullable=True)
    preferred_language = Column(String, nullable=True)
    
    preferences = Column(JSONB, server_default='{}') # UI settings, notification toggles
    kyc_metadata = Column(JSONB, server_default='{}') # OCR / Face Recog raw results

    @property
    def id_number(self):
        from app.config.encryption import decrypt_id
        if self._id_number:
            return decrypt_id(self._id_number)
        return None

    @id_number.setter
    def id_number(self, value):
        from app.config.encryption import encrypt_id
        if value:
            self._id_number = encrypt_id(value)
        else:
            self._id_number = None

    @property
    def bank_account_number(self):
        from app.config.encryption import decrypt_id
        if self._bank_account_number:
            return decrypt_id(self._bank_account_number)
        return None

    @bank_account_number.setter
    def bank_account_number(self, value):
        from app.config.encryption import encrypt_id
        if value:
            self._bank_account_number = encrypt_id(value)
        else:
            self._bank_account_number = None

    @property
    def computed_full_name(self):
        parts = [p for p in [self.first_name, self.middle_name, self.last_name] if p and str(p).strip().lower() != 'n/a']
        if parts:
            return " ".join(parts).strip()
        return self.username or "Agri User"

    @property
    def full_name(self):
        return self.computed_full_name

    # ── Role-specific shortcuts ──
    @property
    def transporter_id(self):
        if self.transporter_profile:
            return self.transporter_profile.id
        return None

    @property
    def farming_type(self):
        if self.farmer_profile:
            return self.farmer_profile.farming_type
        return None

    # ── Ratings & Credit ──
    @property
    def average_rating(self) -> float:
        try:
            # Handle list-like or None safely
            reviews = self.reviews_received if self.reviews_received is not None else []
            valid_reviews = [r for r in reviews if not getattr(r, 'is_flagged', 0)]
            if not valid_reviews:
                return 0.0
            total = sum(r.rating for r in valid_reviews)
            return round(total / len(valid_reviews), 1)
        except Exception:
            return 0.0

    @property
    def review_count(self) -> int:
        try:
            reviews = self.reviews_received if self.reviews_received is not None else []
            return len([r for r in reviews if not getattr(r, 'is_flagged', 0)])
        except Exception:
            return 0

    @property
    def credit_score(self):
        if hasattr(self, 'credit_score_record') and self.credit_score_record:
            # Check if it's a list (backref can sometimes be a list if not uselist=False)
            if isinstance(self.credit_score_record, list):
                return self.credit_score_record[0] if self.credit_score_record else {
                    "score": 100,
                    "level": "Excellent",
                    "last_updated": datetime.now(),
                    "user_id": self.id
                }
            return self.credit_score_record
        
        # Return a synthetic default for users without a record
        return {
            "score": 100,
            "level": "Excellent",
            "last_updated": datetime.now(),
            "user_id": self.id
        }

    def __repr__(self):
        return f"<User(username='{self.username}', roles='{self.roles}')>"


class AdminAuditLog(Base):
    __tablename__ = "admin_audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    admin_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action_type = Column(String, nullable=False) # e.g., "KYC_APPROVE", "KYC_REJECT", "USER_SUSPEND"
    farmer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    buyer_id = Column(UUID(as_uuid=True), ForeignKey("buyers.buyer_id"), nullable=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    ip_address = Column(String, nullable=True)
    old_value = Column(String, nullable=True)
    new_value = Column(String, nullable=True)
    reason = Column(String, nullable=True)

    admin = relationship("User", foreign_keys=[admin_id], back_populates="audit_logs")
    farmer = relationship("User", foreign_keys=[farmer_id])
    buyer = relationship("Buyer")
