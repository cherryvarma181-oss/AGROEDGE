from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from app.api import dependencies
from app.models.notification import Notification as NotificationModel
from app.schemas.notification import NotificationList

router = APIRouter()

@router.get("/", response_model=NotificationList)
def get_notifications(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch notifications for the current user."""
    notifications = db.query(NotificationModel).filter(
        NotificationModel.recipient_id == current_user.id
    ).order_by(NotificationModel.timestamp.desc()).offset(skip).limit(limit).all()
    
    unread_count = db.query(NotificationModel).filter(
        NotificationModel.recipient_id == current_user.id,
        NotificationModel.is_read == False
    ).count()
    
    return {
        "notifications": notifications,
        "unread_count": unread_count
    }

@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Mark a notification as read."""
    notification = db.query(NotificationModel).filter(
        NotificationModel.id == notification_id,
        NotificationModel.recipient_id == current_user.id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    notification.is_read = True
    db.commit()
    return {"status": "success"}
