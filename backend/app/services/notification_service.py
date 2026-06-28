from typing import Any, Optional
from sqlalchemy.orm import Session
from app.models.notification import Notification as NotificationModel
from app.core.sockets import manager
from datetime import datetime
import asyncio

class NotificationService:
    def emit_notification(
        self, 
        db: Session, 
        recipient_id: Any, 
        message: str, 
        type: str, 
        link: Optional[str] = None
    ):
        """Creates a notification in DB and broadcasts it via Global WebSocket."""
        new_notif = NotificationModel(
            recipient_id=recipient_id,
            message=message,
            type=type,
            link=link
        )
        db.add(new_notif)
        db.flush() # Ensure it gets an ID and timestamp
        
        # Broadcast real-time
        notif_payload = {
            "id": str(new_notif.id),
            "recipient_id": str(new_notif.recipient_id),
            "message": message,
            "type": type,
            "link": link,
            "is_read": False,
            "timestamp": str(new_notif.timestamp)
        }
        
        # Determine the event loop for broadcasting
        try:
            # Try to get running loop (works if in an async thread)
            try:
                loop = asyncio.get_running_loop()
            except RuntimeError:
                # If no running loop, use the one captured by the manager
                loop = manager.loop

            if loop and loop.is_running():
                # Schedule the coroutine on the running loop
                asyncio.run_coroutine_threadsafe(
                    manager.send_to_user({
                        "type": "NOTIFICATION",
                        "payload": notif_payload
                    }, str(recipient_id)),
                    loop
                )
            else:
                reason = "No running event loop (manager.loop is None)" if not loop else "Loop is not running"
                print(f"DEBUG: Notification broadcast skipped for user {recipient_id}: {reason}")
        except Exception as e:
            import traceback
            print(f"DEBUG: Notification broadcast failed for user {recipient_id}: {str(e)}")
            traceback.print_exc()
        return new_notif

    def emit_admin_notification(self, db: Session, message: str, type: str, link: Optional[str] = None):
        """Emits a notification to all admin users."""
        from app.models.user import User
        # Fetch users who have 'admin' in their roles array
        # This requires PostgreSQL's array overlap/contains operator
        admins = db.query(User).filter(User.roles.any("admin")).all()
        for admin in admins:
            self.emit_notification(db, admin.id, message, type, link)


notification_service = NotificationService()
