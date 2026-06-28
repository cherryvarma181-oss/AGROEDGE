from pydantic import BaseModel, Field, field_validator, computed_field
from typing import Optional
from uuid import UUID
from datetime import datetime
from app.schemas.credit_score import CreditScoreRead
import uuid

class SellerBase(BaseModel):
    latitude: Optional[float] = Field(None, exclude=True)
    longitude: Optional[float] = Field(None, exclude=True)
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

class SellerCreate(SellerBase):
    pass

class SellerUpdate(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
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

class SellerResponse(SellerBase):
    seller_id: UUID
    user_id: int
    user: Optional[UserResponse] = None
    
    # Personal Identity (inherited from user)
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    last_name: Optional[str] = None
    gender: Optional[str] = None
    mobile_number: Optional[str] = None
    education_level: Optional[str] = None
    preferred_language: Optional[str] = None
    date_of_birth: Optional[datetime] = None
    
    # Location (inherited from user)
    country: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    pincode: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

    # Images and Documents
    id_document_url: Optional[str] = None
    photo_url: Optional[str] = None
    id_type: Optional[str] = None
    id_number: Optional[str] = None
    
    # Bank Details
    bank_account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_name: Optional[str] = None
    bank_verified: bool = False
    payout_enabled: bool = False
    blank_check_url: Optional[str] = None

    id_verified: bool
    photo_verified: bool = False
    profile_status: str
    rejection_reason: Optional[str] = None
    face_confidence: Optional[str] = Field(None, exclude=True)
    created_at: datetime = Field(..., exclude=True)
    updated_at: Optional[datetime] = Field(None, exclude=True)
    credit_score: Optional[CreditScoreRead] = None
    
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

class SellerPublicResponse(BaseModel):
    seller_id: UUID
    first_name: str
    last_name: str
    photo_url: Optional[str] = None
    state: str
    district: str
    village: str
    id_verified: bool
    bank_verified: bool
    profile_status: str
    credit_score: Optional[CreditScoreRead] = None

    class Config:
        from_attributes = True
