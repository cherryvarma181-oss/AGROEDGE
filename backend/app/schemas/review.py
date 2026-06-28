from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID
from datetime import datetime

class ReviewBase(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    review_text: Optional[str] = None

class ReviewCreate(ReviewBase):
    transporter_id: Optional[int] = None

class ReviewOut(ReviewBase):
    id: UUID
    order_id: UUID
    reviewer_id: int
    reviewee_id: int
    reviewer_name: Optional[str] = None
    reviewer_username: Optional[str] = None
    reviewee_name: Optional[str] = None
    transporter_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True
