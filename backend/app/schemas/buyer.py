from pydantic import BaseModel, EmailStr, field_validator, computed_field
from typing import Optional, List
from datetime import datetime
from decimal import Decimal
from uuid import UUID
from app.schemas.credit_score import CreditScoreRead

class BuyerBase(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    buyer_type: Optional[str] = None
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
    id_type: Optional[str] = None
    id_number: Optional[str] = None
    bank_account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_name: Optional[str] = None
    bank_verified: Optional[bool] = False
    payout_enabled: Optional[bool] = False
    blank_check_url: Optional[str] = None

class BuyerCreate(BuyerBase):
    photo_url: Optional[str] = None
    id_type: Optional[str] = None
    id_number: Optional[str] = None
    id_document_url: Optional[str] = None

class BuyerUpdate(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    buyer_type: Optional[str] = None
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
    id_type: Optional[str] = None
    id_number: Optional[str] = None
    bank_account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_name: Optional[str] = None
    bank_verified: Optional[bool] = None
    payout_enabled: Optional[bool] = None
    blank_check_url: Optional[str] = None


from app.schemas.user import UserResponse

class BuyerResponse(BuyerBase):
    buyer_id: UUID
    user_id: int
    user: Optional[UserResponse] = None
    
    # Personal Identity (inherited from user)
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    last_name: Optional[str] = None
    gender: Optional[str] = None
    mobile_number: Optional[str] = None
    education_level: Optional[str] = None
    preferred_language: Optional[str] = "English"
    date_of_birth: Optional[datetime] = None
    
    # Location (inherited from user)
    country: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    city: Optional[str] = None
    pincode: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    address: Optional[str] = None
    
    # Images and Documents
    photo_url: Optional[str] = None
    id_type: Optional[str] = None
    id_number: Optional[str] = None
    id_document_url: Optional[str] = None
    
    # Bank Details
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_verified: Optional[bool] = False
    payout_enabled: Optional[bool] = False
    blank_check_url: Optional[str] = None
    id_verified: bool
    photo_verified: bool = False
    face_confidence: Optional[str] = None
    profile_status: str
    rejection_reason: Optional[str] = None
    buyer_type: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    credit_score: Optional[CreditScoreRead] = None

    # Financial Metrics (Admin Visibility)
    total_purchases: Decimal = Decimal("0.0")
    total_platform_margin: Decimal = Decimal("0.0")
    average_margin_percent: Decimal = Decimal("0.0")
    platform_margin_limit: Decimal = Decimal("10.0") # Contextual global limit
    
    @computed_field
    @property
    def age(self) -> Optional[int]:
        if not self.date_of_birth:
            return None
        today = datetime.now()
        dob = self.date_of_birth
        return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))

    class Config:
        from_attributes = True
