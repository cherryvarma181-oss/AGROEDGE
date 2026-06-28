from sqlalchemy import Column, Integer, String, Boolean, Float, ForeignKey, Enum, DateTime, func
from sqlalchemy.orm import relationship
from app.db.session import Base
import enum

class BusinessType(str, enum.Enum):
    OWNER = "OWNER"
    AGENT = "AGENT"
    RENTAL = "RENTAL"
    COMPANY = "COMPANY"

class VehicleType(str, enum.Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"
    REFRIGERATED = "REFRIGERATED"
    COLD_CHAIN = "COLD_CHAIN"

class KYCStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"

class TransporterProfile(Base):
    __tablename__ = "transporter_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    
    business_name = Column(String, nullable=False)
    business_type = Column(Enum(BusinessType), nullable=False)
    
    # Personal Identity
    first_name = Column(String, nullable=False)
    middle_name = Column(String, nullable=True)
    last_name = Column(String, nullable=False)
    date_of_birth = Column(DateTime, nullable=True)
    gender = Column(String, nullable=True)

    vehicle_type = Column(Enum(VehicleType), nullable=False)
    vehicle_number = Column(String, nullable=False)
    capacity_kg = Column(Float, nullable=False)
    service_radius_km = Column(Integer, default=50)
    service_area = Column(String, nullable=True) # E.g., "Bangalore", "Karnataka"
    is_available = Column(Boolean, default=True)
    
    # Locations
    current_location_lat = Column(Float, nullable=True)
    current_location_lng = Column(Float, nullable=True)
    
    # Regional Priority Information
    village = Column(String, nullable=True)
    district = Column(String, nullable=True)
    state = Column(String, nullable=True)
    
    # KYC Details
    face_photo_url = Column(String, nullable=True)
    license_front_url = Column(String, nullable=True)
    license_back_url = Column(String, nullable=True)
    rc_book_url = Column(String, nullable=True)
    vehicle_insurance_url = Column(String, nullable=True)
    pollution_cert_url = Column(String, nullable=True)
    permit_url = Column(String, nullable=True)
    
    # Status
    kyc_status = Column(Enum(KYCStatus), default=KYCStatus.PENDING)
    rejection_reason = Column(String, nullable=True)
    is_verified = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    # Banking Details
    razorpay_account_id = Column(String, nullable=True) # Razorpay Route/X Account ID
    _bank_account_number = Column("bank_account_number", String, nullable=True) # Encrypted
    ifsc_code = Column(String, nullable=True)
    bank_name = Column(String, nullable=True)
    bank_verified = Column(Boolean, default=False)
    payout_enabled = Column(Boolean, default=False)
    blank_check_url = Column(String, nullable=True)
    
    # Performance Metrics
    rating = Column(Float, default=5.0)
    success_rate = Column(Float, default=100.0) # Percentage
    acceptance_rate = Column(Float, default=100.0) # Percentage
    on_time_rate = Column(Float, default=100.0) # Percentage
    trust_score = Column(Float, default=0.0)
    total_completed_trips = Column(Integer, default=0)
    is_veteran = Column(Boolean, default=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    # Relationships
    user = relationship("User", back_populates="transporter_profile")
    deliveries = relationship("Delivery", back_populates="transporter")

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
    def first_name(self):
        return self.user.first_name if self.user else None

    @property
    def middle_name(self):
        return self.user.middle_name if self.user else None

    @property
    def last_name(self):
        return self.user.last_name if self.user else None

    @property
    def full_name(self):
        return self.user.computed_full_name if self.user else None

    @property
    def is_verified(self):
        return self.kyc_status == KYCStatus.APPROVED

    @property
    def gender(self):
        return self.user.gender if self.user else None

    @property
    def date_of_birth(self):
        return self.user.date_of_birth if self.user else None

    @property
    def mobile_number(self):
        return self.user.mobile_number if self.user else None

    @property
    def face_photo_url(self):
        return self.user.photo_url if self.user else None

    @property
    def village(self):
        return (self.user.address_metadata or {}).get("village") if self.user else None

    @property
    def district(self):
        return self.user.district if self.user else None

    @property
    def state(self):
        return self.user.state if self.user else None
