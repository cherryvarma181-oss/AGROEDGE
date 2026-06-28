from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from uuid import UUID

class NotificationBase(BaseModel):
    message: str
    type: Optional[str] = "GENERAL"
    link: Optional[str] = None

class NotificationCreate(NotificationBase):
    recipient_id: int

class NotificationUpdate(BaseModel):
    is_read: bool

class Notification(NotificationBase):
    id: UUID
    recipient_id: int = Field(..., exclude=True)
    is_read: bool
    timestamp: datetime

    model_config = {
        "from_attributes": True
    }

class NotificationList(BaseModel):
    notifications: List[Notification]
    unread_count: int
