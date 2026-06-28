from pydantic import BaseModel, field_validator
from typing import Optional, List
from uuid import UUID
from datetime import date, datetime


class CertificationCreate(BaseModel):
    cert_type: str
    cert_name: Optional[str] = None
    cert_number: Optional[str] = None
    issuer: str
    applies_to_all_crops: bool = True
    crop_names: Optional[str] = None       # comma-separated or JSON string
    issue_date: date
    is_non_expirable: bool = False
    expiry_date: Optional[date] = None
    file_url: str

    @field_validator("expiry_date")
    @classmethod
    def validate_expiry(cls, v, info):
        is_non_expirable = info.data.get("is_non_expirable", False)
        if not is_non_expirable and v is None:
            raise ValueError("Expiry date is required unless certificate is non-expirable")
        return v

    model_config = {"from_attributes": True}


class CertificationUpdate(BaseModel):
    cert_type: Optional[str] = None
    cert_name: Optional[str] = None
    cert_number: Optional[str] = None
    issuer: Optional[str] = None
    applies_to_all_crops: Optional[bool] = None
    crop_names: Optional[str] = None
    issue_date: Optional[date] = None
    is_non_expirable: Optional[bool] = None
    expiry_date: Optional[date] = None
    file_url: Optional[str] = None

    model_config = {"from_attributes": True}


class CertificationAdminReview(BaseModel):
    status: str     # VALID or REJECTED
    admin_notes: Optional[str] = None

    model_config = {"from_attributes": True}


class CertificationResponse(BaseModel):
    cert_id: UUID
    farmer_id: Optional[UUID] = None
    seller_id: Optional[UUID] = None
    cert_type: str
    cert_name: Optional[str] = None
    cert_number: Optional[str] = None
    issuer: str
    applies_to_all_crops: bool
    crop_names: Optional[str] = None
    issue_date: date
    is_non_expirable: bool
    expiry_date: Optional[date] = None
    file_url: str
    status: str
    admin_notes: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    is_expired: Optional[bool] = False

    model_config = {"from_attributes": True}


class CertificationAdminListItem(CertificationResponse):
    """Extended response for admin view — includes farmer name for the queue."""
    farmer_first_name: Optional[str] = None
    farmer_last_name: Optional[str] = None
    farmer_mobile: Optional[str] = None

    model_config = {"from_attributes": True}
