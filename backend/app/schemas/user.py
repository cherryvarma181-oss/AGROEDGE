from pydantic import BaseModel, EmailStr, field_validator, Field
from typing import Optional
from datetime import datetime
from .credit_score import CreditScoreRead

class UserBase(BaseModel):
    username: Optional[str] = None
    email: Optional[EmailStr] = None
    mobile_number: Optional[str] = None
    is_active: bool = True
    roles: list[str] = ["farmer"]


class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    username: Optional[str] = None
    email: Optional[EmailStr] = None
    mobile_number: Optional[str] = None
    is_active: Optional[bool] = None
    roles: Optional[list[str]] = None

class UserResponse(UserBase):
    id: int
    is_phone_verified: bool
    created_at: datetime
    suspension_reason: Optional[str] = None
    
    # Computed fields from model properties — Identity
    full_name: Optional[str] = None
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    last_name: Optional[str] = None
    gender: Optional[str] = None
    date_of_birth: Optional[datetime] = None
    photo_url: Optional[str] = None

    # Location
    country: Optional[str] = "India"
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    city: Optional[str] = None
    pincode: Optional[str] = None
    address: Optional[str] = None

    # Government ID / KYC
    id_type: Optional[str] = None
    id_number: Optional[str] = None
    id_verified: Optional[bool] = False
    id_document_url: Optional[str] = None

    # Banking / Payout
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_verified: Optional[bool] = False
    payout_enabled: Optional[bool] = False
    blank_check_url: Optional[str] = None

    # Education & Language
    education_level: Optional[str] = None
    preferred_language: Optional[str] = None

    # Role-specific
    transporter_id: Optional[int] = None
    credit_score: Optional[CreditScoreRead] = None

    class Config:
        from_attributes = True


