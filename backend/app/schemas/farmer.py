from pydantic import BaseModel, Field, field_validator, field_validator, model_validator, computed_field
from typing import Optional, List
from uuid import UUID
from datetime import datetime
from app.schemas.credit_score import CreditScoreRead
from decimal import Decimal
from app.models.farmer import GenderEnum, IDTypeEnum, ProfileStatusEnum, KYCTierEnum, FarmingTypeEnum

class FarmerCropExperienceBase(BaseModel):
    crop_name: str

class FarmerCropExperienceCreate(FarmerCropExperienceBase):
    pass

class FarmerCropExperienceResponse(FarmerCropExperienceBase):
    id: int
    farmer_id: UUID

    class Config:
        from_attributes = True

class FarmerBase(BaseModel):
    farming_experience_years: int = Field(..., ge=0)
    
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    
    total_landholding: Decimal = Field(..., gt=0)
    soil_test_history: bool = False
    irrigation_type: str = "Rainfed"
    farming_type: Optional[FarmingTypeEnum] = None
    
    # Section 1: Images
    photo_verified: bool = False
    
    # Using list of strings for simplicity in input, we'll convert to related objects
    crops_familiar_with: List[str] = []

    # Identity and banking fields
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

class FarmerCreate(FarmerBase):
    pass

class FarmerUpdate(BaseModel):
    farming_experience_years: Optional[int] = Field(None, ge=0)
    
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    
    total_landholding: Optional[Decimal] = Field(None, gt=0)
    soil_test_history: Optional[bool] = None
    irrigation_type: Optional[str] = None
    farming_type: Optional[FarmingTypeEnum] = None
    
    crops_familiar_with: Optional[List[str]] = None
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

class FarmerResponse(FarmerBase):
    farmer_id: UUID
    user_id: int = Field(..., exclude=True)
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
    photo_verified: bool
    
    @computed_field
    @property
    def age(self) -> Optional[int]:
        if not self.date_of_birth:
            return None
        today = datetime.now()
        dob = self.date_of_birth
        return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    
    id_type: Optional[str] = None
    # We generally don't return the full ID number for privacy, maybe just status or masked
    id_verified: bool
    
    profile_status: ProfileStatusEnum
    kyc_tier: KYCTierEnum
    rejection_reason: Optional[str] = None
    face_confidence: Optional[str] = None
    
    # Payout info (mask account number for security)
    bank_account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    bank_name: Optional[str] = None
    bank_verified: bool = False
    payout_enabled: Optional[bool] = False
    blank_check_url: Optional[str] = None
    razorpay_account_id: Optional[str] = None
    
    created_at: datetime
    updated_at: Optional[datetime] = None
    credit_score: Optional[CreditScoreRead] = None
    
    crop_experiences: List[FarmerCropExperienceResponse] = Field(default=[], exclude=True)
    
    @model_validator(mode='after')
    def populate_crops_familiar_with(self) -> 'FarmerResponse':
        if self.crop_experiences and not self.crops_familiar_with:
            self.crops_familiar_with = [ce.crop_name for ce in self.crop_experiences]
        return self

    class Config:
        from_attributes = True
