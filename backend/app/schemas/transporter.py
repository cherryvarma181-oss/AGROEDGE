from pydantic import BaseModel, Field, field_validator, HttpUrl
from datetime import datetime
from typing import Optional, List
from uuid import UUID
from app.models.transporter import BusinessType, VehicleType, KYCStatus
from app.schemas.user import UserResponse

class TransporterBase(BaseModel):
    business_name: str
    business_type: BusinessType
    
    vehicle_type: VehicleType
    vehicle_number: str
    capacity_kg: float
    service_radius_km: int = 50
    service_area: Optional[str] = None
    is_available: bool = True

    # Document URLs (Specific to transporter)
    license_front_url: Optional[str] = None
    license_back_url: Optional[str] = None
    rc_book_url: Optional[str] = None
    vehicle_insurance_url: Optional[str] = None
    pollution_cert_url: Optional[str] = None
    permit_url: Optional[str] = None

    # Banking Details
    bank_name: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_verified: Optional[bool] = False
    payout_enabled: Optional[bool] = False
    blank_check_url: Optional[str] = None

    # Identity and location fields
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    last_name: Optional[str] = None
    gender: Optional[str] = None
    mobile_number: Optional[str] = None
    education_level: Optional[str] = None
    preferred_language: Optional[str] = None
    date_of_birth: Optional[datetime] = None
    country: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    pincode: Optional[str] = None
    address: Optional[str] = None
    id_document_url: Optional[str] = None
    photo_url: Optional[str] = None
    face_photo_url: Optional[str] = None
    id_type: Optional[str] = None
    id_number: Optional[str] = None


class TransporterCreate(TransporterBase):
    pass

class TransporterUpdate(BaseModel):
    business_name: Optional[str] = None
    business_type: Optional[BusinessType] = None
    
    vehicle_type: Optional[VehicleType] = None
    vehicle_number: Optional[str] = None
    capacity_kg: Optional[float] = None
    service_radius_km: Optional[int] = None
    service_area: Optional[str] = None
    is_available: Optional[bool] = None
    is_active: Optional[bool] = None
    current_location_lat: Optional[float] = None
    current_location_lng: Optional[float] = None

    # Document URLs (Specific to transporter)
    license_front_url: Optional[str] = None
    license_back_url: Optional[str] = None
    rc_book_url: Optional[str] = None
    vehicle_insurance_url: Optional[str] = None
    pollution_cert_url: Optional[str] = None
    permit_url: Optional[str] = None

    # Banking Details
    bank_name: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_verified: Optional[bool] = False
    payout_enabled: Optional[bool] = False
    blank_check_url: Optional[str] = None

    # Identity and location fields
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    last_name: Optional[str] = None
    gender: Optional[str] = None
    mobile_number: Optional[str] = None
    education_level: Optional[str] = None
    preferred_language: Optional[str] = None
    date_of_birth: Optional[datetime] = None
    country: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    pincode: Optional[str] = None
    address: Optional[str] = None
    id_document_url: Optional[str] = None
    photo_url: Optional[str] = None
    face_photo_url: Optional[str] = None
    id_type: Optional[str] = None
    id_number: Optional[str] = None


class TransporterProfileUpdate(TransporterUpdate):
    pass

class TransporterKYCUpdate(BaseModel):
    face_photo_url: Optional[str] = None
    license_front_url: Optional[str] = None
    license_back_url: Optional[str] = None
    rc_book_url: Optional[str] = None
    vehicle_insurance_url: Optional[str] = None
    pollution_cert_url: Optional[str] = None
    permit_url: Optional[str] = None

class TransporterResponse(TransporterBase):
    id: int
    user_id: int
    user: Optional[UserResponse] = None
    is_verified: bool
    is_active: bool
    kyc_status: KYCStatus
    rejection_reason: Optional[str] = None
    current_location_lat: Optional[float] = None
    current_location_lng: Optional[float] = None
    
    # Personal Identity (inherited from user)
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    last_name: Optional[str] = None
    date_of_birth: Optional[datetime] = None
    gender: Optional[str] = None
    
    # Locations (inherited from user)
    village: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    
    # Inherited from user
    face_photo_url: Optional[str] = None
    
    # Performance Metrics
    rating: Optional[float] = 5.0
    success_rate: Optional[float] = 100.0
    acceptance_rate: Optional[float] = 100.0
    on_time_rate: Optional[float] = 100.0
    trust_score: Optional[float] = 0.0
    total_completed_trips: Optional[int] = 0
    is_veteran: Optional[bool] = False
    
    created_at: datetime
    mobile_number: Optional[str] = None
    full_name: Optional[str] = None
    
    # Banking Details
    bank_name: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_verified: Optional[bool] = False
    payout_enabled: Optional[bool] = False
    blank_check_url: Optional[str] = None


    class Config:
        from_attributes = True

    @classmethod
    def model_validate(cls, *args, **kwargs):
        return super().model_validate(*args, **kwargs)

    # Automatically swap None defaults if database has NULLs
    def __init__(self, **data):
        super().__init__(**data)
        if self.rating is None: self.rating = 5.0
        if self.success_rate is None: self.success_rate = 100.0
        if self.acceptance_rate is None: self.acceptance_rate = 100.0
        if self.on_time_rate is None: self.on_time_rate = 100.0
        if self.trust_score is None: self.trust_score = 0.0
        if self.total_completed_trips is None: self.total_completed_trips = 0
        if self.is_veteran is None: self.is_veteran = False
        if self.payout_enabled is None: self.payout_enabled = False
        if self.bank_verified is None: self.bank_verified = False

