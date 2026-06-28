from sqlalchemy.orm import Session
from typing import List, Optional, Any
from uuid import UUID
from app.repositories.order_repo import order_repo
from app.models.order import Order as OrderModel
from app.services.notification_service import notification_service
from app.services.credit_score_service import credit_score_service

class OrderService:
    def get_order(self, db: Session, order_id: UUID):
        return order_repo.get_order(db, order_id)

    def update_order_status(self, db: Session, order_id: UUID, status: str):
        db_order = order_repo.get_order(db, order_id)
        if db_order:
            old_status = db_order.status
            db_order.status = status
            
            # Auto-Reallocation Logic
            if status == "CANCELLED" and old_status != "CANCELLED":
                listing = db_order.listing
                if listing:
                    # Restore quantity
                    listing.quantity += db_order.quantity
                    print(f"DEBUG: Reallocated {db_order.quantity} {listing.unit} to listing {listing.id} due to order cancellation.")
                    
                    # If listing was SOLD, revert it to ACTIVE
                    if listing.status == "SOLD":
                        listing.status = "ACTIVE"
                        listing.sold_at = None
                        listing.buyer_id = None
                        print(f"DEBUG: Listing {listing.id} status reverted to ACTIVE.")

            db.add(db_order)
            db.commit()
            db.refresh(db_order)

            # Trigger Credit Score update for BOTH buyer and seller
            try:
                if status == "DELIVERED":
                    credit_score_service.adjust_score(db, db_order.buyer_id, "TRUST_SCORE_BUYER_COMPLETED", "Order Completed", 3, str(order_id))
                    credit_score_service.adjust_score(db, db_order.listing.seller_user_id, "TRUST_SCORE_FARMER_DELIVERED", "Order Delivered", 5, str(order_id))
                elif status == "CANCELLED":
                    credit_score_service.adjust_score(db, db_order.buyer_id, "TRUST_SCORE_BUYER_CANCELLED", "Order Cancelled", -10, str(order_id))
                    credit_score_service.adjust_score(db, db_order.listing.seller_user_id, "TRUST_SCORE_FARMER_CANCELLED", "Order Cancelled", -10, str(order_id))
            except Exception as e:
                print(f"Warning: Failed to update credit score on order status change: {e}")

            return db_order
        return None

    def create_review(self, db: Session, order_id: UUID, current_user_id: int, rating: int, review_text: Optional[str] = None, transporter_id: Optional[int] = None):
        from app.models.review import Review
        from app.models.transporter import TransporterProfile
        
        db_order = order_repo.get_order(db, order_id)
        if not db_order:
            return None, "Order not found"
        
        if db_order.status not in ["DELIVERED", "CONFIRMED"]:
            return None, "Only delivered or confirmed orders can be reviewed"
        
        # Determine roles
        is_buyer = db_order.buyer_id == current_user_id
        is_seller = db_order.listing.seller_user_id == current_user_id
        
        if not is_buyer and not is_seller:
            return None, "You are not authorized to review this order"
        
        # Resolve Reviewee
        if transporter_id:
            # Reviewing the transporter
            transporter_profile = db.query(TransporterProfile).filter(TransporterProfile.id == transporter_id).first()
            if not transporter_profile:
                return None, "Transporter profile not found"
            
            # Verify this transporter was actually on the order
            if not db_order.delivery or db_order.delivery.transporter_id != transporter_id:
                return None, "This transporter did not handle this order"
            
            reviewee_id = transporter_profile.user_id
        else:
            # Reviewing the other party (Buyer or Seller)
            reviewee_id = db_order.listing.seller_user_id if is_buyer else db_order.buyer_id
        
        # Check for existing review for THIS specific reviewee on THIS order
        existing = db.query(Review).filter(
            Review.order_id == order_id,
            Review.reviewer_id == current_user_id,
            Review.reviewee_id == reviewee_id
        ).first()
        
        if existing:
            return None, f"You have already reviewed this {'transporter' if transporter_id else 'party'} for this order"
        
        new_review = Review(
            order_id=order_id,
            reviewer_id=current_user_id,
            reviewee_id=reviewee_id,
            transporter_id=transporter_id,
            rating=rating,
            review_text=review_text
        )
        
        db.add(new_review)
        db.commit()
        db.refresh(new_review)
        
        # Recalculate Rating if it's a Transporter Review
        if transporter_id:
            self._update_transporter_rating(db, transporter_id)
        
        # Notify the reviewee
        try:
            from app.services.notification_service import notification_service
            notification_service.notify_user(
                db, 
                reviewee_id, 
                "NEW_REVIEW", 
                f"You received a {rating}-star review for Order #{str(order_id)[:8]}",
                {"order_id": str(order_id), "rating": rating}
            )
        except Exception as e:
            print(f"Warning: Failed to send review notification: {e}")

        # Trigger Credit Score update for the REVIEWEE (Non-transporters only for now)
        if not transporter_id:
            try:
                if rating == 5:
                    point_val = 5 if is_buyer else 2
                    credit_score_service.adjust_score(db, reviewee_id, "TRUST_SCORE_RATING_5", "5-Star Rating Received", point_val, str(order_id))
                elif rating <= 3:
                    point_val = -5 if is_buyer else -10
                    credit_score_service.adjust_score(db, reviewee_id, "TRUST_SCORE_RATING_LOW", "Low Rating Received", point_val, str(order_id))
            except Exception as e:
                print(f"Warning: Failed to update credit score on new review: {e}")
            
        return new_review, None

    def _update_transporter_rating(self, db: Session, transporter_id: int):
        """Calculate and update the average rating for a transporter."""
        from app.models.review import Review
        from app.models.transporter import TransporterProfile
        from sqlalchemy import func

        stats = db.query(
            func.avg(Review.rating),
            func.count(Review.id)
        ).filter(Review.transporter_id == transporter_id).first()

        avg_rating = stats[0] if stats[0] else 5.0 # Default to 5.0 if no reviews
        
        db.query(TransporterProfile).filter(TransporterProfile.id == transporter_id).update({
            "rating": avg_rating
        })
        db.commit()

    def update_transporter_performance(self, db: Session, transporter_id: int):
        """Update transporter performance metrics after a successful delivery."""
        from app.models.transporter import TransporterProfile
        from app.models.delivery import Delivery, DeliveryStatus
        from sqlalchemy import func
        from datetime import datetime

        transporter = db.query(TransporterProfile).filter(TransporterProfile.id == transporter_id).first()
        if not transporter:
            return

        # 1. Total Completed Trips
        completed_trips = db.query(func.count(Delivery.id)).filter(
            Delivery.transporter_id == transporter_id,
            Delivery.status == DeliveryStatus.CONFIRMED
        ).scalar() or 0

        # 2. Success Rate (Completed / Total Concluded Jobs)
        # Avoid penalizing for active "IN_TRANSIT" etc. 
        # Only count jobs that reached a terminal state (CONFIRMED or FAILED/CANCELLED).
        # For now, let's count CONFIRMED vs anything assigned that isn't active.
        total_terminal = db.query(func.count(Delivery.id)).filter(
            Delivery.transporter_id == transporter_id,
            Delivery.status.in_([DeliveryStatus.CONFIRMED])
        ).scalar() or completed_trips
        
        if total_terminal == 0:
            success_rate = 100.0
        else:
            success_rate = (completed_trips / max(total_terminal, 1)) * 100.0

        # 3. On-Time Rate
        # A delivery is "on-time" if actual_delivery_time <= estimated_eta
        # Both should be UTC-aware for accurate comparison.
        on_time_trips = db.query(func.count(Delivery.id)).filter(
            Delivery.transporter_id == transporter_id,
            Delivery.status == DeliveryStatus.CONFIRMED,
            Delivery.actual_delivery_time <= Delivery.estimated_eta
        ).scalar() or 0

        on_time_rate = (on_time_trips / max(completed_trips, 1) * 100.0) if completed_trips > 0 else 100.0
        
        # Update TransporterProfile
        transporter.total_completed_trips = completed_trips
        transporter.success_rate = round(success_rate, 2)
        transporter.on_time_rate = round(on_time_rate, 2)
        
        db.add(transporter)
        db.commit()

order_service = OrderService()
