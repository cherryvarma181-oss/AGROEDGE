from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from app.api import dependencies
from app.models.notification import Notification as NotificationModel
from app.schemas.notification import NotificationList
from app.api.v1.market_listings_router import router as listings_router
from app.api.v1.market_auctions_router import router as auctions_router
from app.api.v1.market_orders_router import router as orders_router
from app.api.v1.market_requirements_router import router as requirements_router

router = APIRouter()

# Include sub-routers
router.include_router(listings_router, tags=["Market Listings"])
router.include_router(auctions_router, tags=["Market Auctions"])
router.include_router(orders_router, tags=["Market Orders"])
router.include_router(requirements_router, prefix="/requirements", tags=["Market Requirements"])

@router.get("/platform-config")
def get_platform_config(
    db: Session = Depends(dependencies.get_db)
):
    """Return all platform settings as a key-value map for any user."""
    from app.models.setting import AppSetting
    settings = db.query(AppSetting).all()
    return {s.key: s.value for s in settings}

@router.get("/notifications", response_model=NotificationList)
def get_notifications(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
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
    
    return {"notifications": notifications, "unread_count": unread_count}


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Mark a specific notification as read."""
    notification = db.query(NotificationModel).filter(
        NotificationModel.id == notification_id,
        NotificationModel.recipient_id == current_user.id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    notification.is_read = True
    db.commit()
    return {"status": "success"}


@router.delete("/notifications/{notification_id}")
def delete_notification(
    notification_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Delete a specific notification."""
    notification = db.query(NotificationModel).filter(
        NotificationModel.id == notification_id,
        NotificationModel.recipient_id == current_user.id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    db.delete(notification)
    db.commit()
    return {"status": "success"}
