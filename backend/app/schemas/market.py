from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from uuid import UUID
from decimal import Decimal

class RequirementBase(BaseModel):
    crop_name: str
    quantity: Decimal
    unit: str
    grade: Optional[str] = None
    min_price: Optional[Decimal] = None
    max_price: Optional[Decimal] = None
    delivery_location: Optional[str] = None
    required_date: Optional[datetime] = None

class RequirementCreate(RequirementBase):
    pass

class RequirementResponse(RequirementBase):
    id: UUID
    buyer_id: int
    buyer_name: Optional[str] = None
    buyer_mobile: Optional[str] = None
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class RequirementFilter(BaseModel):
    crop_name: Optional[str] = None
    status: Optional[str] = None
