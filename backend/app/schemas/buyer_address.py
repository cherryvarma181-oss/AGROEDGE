from pydantic import BaseModel, field_validator
from typing import Optional
from uuid import UUID
from datetime import datetime

class BuyerAddressBase(BaseModel):
    name: Optional[str] = None
    first_name: str
    last_name: str
    mobile_number: str
    address: str
    village: Optional[str] = None
    district: str
    state: str
    pincode: str
    country: str = "India"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_default: bool = False


class BuyerAddressCreate(BuyerAddressBase):
    pass

class BuyerAddressUpdate(BaseModel):
    name: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    mobile_number: Optional[str] = None
    address: Optional[str] = None
    village: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    country: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_default: Optional[bool] = None


class BuyerAddressResponse(BuyerAddressBase):
    id: UUID
    buyer_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
