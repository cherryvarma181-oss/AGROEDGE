from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional

class CreditScoreBase(BaseModel):
    score: int
    level: str
    last_updated: datetime = Field(..., exclude=True)

class CreditScoreRead(CreditScoreBase):
    user_id: int = Field(..., exclude=True)

    class Config:
        from_attributes = True
