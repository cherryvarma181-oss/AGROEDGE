from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from app.api import dependencies
from app.services.order_service import order_service
from app.schemas.order import Order, OrderResponse
from app.schemas.review import ReviewCreate, ReviewOut

router = APIRouter()

@router.post("/{order_id}/review", response_model=ReviewOut)
def submit_order_review(
    order_id: UUID,
    review_in: ReviewCreate,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Submit a review for an order."""
    review, error = order_service.create_review(
        db, order_id, current_user.id, review_in.rating, review_in.review_text, review_in.transporter_id
    )
    if error:
        raise HTTPException(status_code=400, detail=error)
    return review

@router.get("/{order_id}", response_model=OrderResponse)
def get_order(
    order_id: UUID, 
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch order details."""
    db_order = order_service.get_order(db, order_id)
    if not db_order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # Check if a review exists for this order by this user (Parties: Seller/Farmer and Transporter)
    from app.models.review import Review
    existing_seller_review = db.query(Review).filter(
        Review.order_id == order_id,
        Review.reviewer_id == current_user.id,
        Review.transporter_id == None
    ).first()

    existing_transporter_review = db.query(Review).filter(
        Review.order_id == order_id,
        Review.reviewer_id == current_user.id,
        Review.transporter_id != None
    ).first()
    
    # Fetch Admin Settings for dynamic invoice taxes
    from app.models.setting import AppSetting
    pf_setting = db.query(AppSetting).filter(AppSetting.key == "platform_fee_percent").first()
    pgst_setting = db.query(AppSetting).filter(AppSetting.key == "platform_gst_percent").first()
    lgst_setting = db.query(AppSetting).filter(AppSetting.key == "logistics_gst_percent").first()
    
    # Check Delivery Bidding Status
    is_assigned = False
    has_bidding = False
    if db_order.delivery:
        from app.models.delivery import DeliveryStatus
        is_assigned = db_order.delivery.status in [DeliveryStatus.TRANSPORTER_ASSIGNED, DeliveryStatus.IN_TRANSIT, DeliveryStatus.DELIVERED]
        if db_order.delivery.winning_bid_id:
            has_bidding = True

    # We use a helper to attach the flag since SQLAlchemy models aren't directly mutable for schema fields easily
    response_data = OrderResponse.from_orm(db_order)
    response_data.is_reviewed = existing_seller_review is not None
    response_data.is_transporter_reviewed = existing_transporter_review is not None
    
    response_data.platform_fee_percent = float(pf_setting.value) if pf_setting else 1.0
    response_data.platform_gst_percent = float(pgst_setting.value) if pgst_setting else 18.0
    response_data.logistics_gst_percent = float(lgst_setting.value) if lgst_setting else 5.0
    response_data.is_transporter_assigned = is_assigned
    response_data.has_bidding_changes = has_bidding
    response_data.is_proforma = not is_assigned

    # Set Buyer Details
    response_data.buyer_full_name = db_order.buyer.full_name if db_order.buyer else "Buyer"
    response_data.buyer_username = db_order.buyer.username if db_order.buyer else None
    response_data.buyer_mobile = db_order.buyer.mobile_number if db_order.buyer else "N/A"
    response_data.buyer_state = db_order.delivery_address_rel.state if db_order.delivery_address_rel else None
    response_data.buyer_pincode = db_order.delivery_address_rel.pincode if db_order.delivery_address_rel else None
    
    # Set Seller Details
    if db_order.listing and db_order.listing.seller:
        seller_user = db_order.listing.seller
        response_data.seller_full_name = seller_user.full_name
        response_data.seller_username = seller_user.username
        response_data.seller_mobile = seller_user.mobile_number
        response_data.seller_address = getattr(seller_user, 'address', 'Address not specified')
        response_data.seller_village = getattr(seller_user, 'village', None)
        response_data.seller_district = getattr(seller_user, 'district', None)
        response_data.seller_state = getattr(seller_user, 'state', None)
        response_data.seller_pincode = getattr(seller_user, 'pincode', None)
    
    # Set Listing details
    if db_order.listing:
        listing = db_order.listing
        product_name = None
        if listing.product:
            product_name = listing.product.name
        elif listing.custom_product_name:
            product_name = listing.custom_product_name
        else:
            product_name = listing.title
            
        response_data.listing_title = product_name
        
    # Check for resolved dispute (Credit Note)
    from app.models.dispute import Dispute
    dispute = db.query(Dispute).filter(
        Dispute.order_id == order_id,
        Dispute.status.in_(["RESOLVED_PARTIAL", "RESOLVED_REFUNDED"]),
        Dispute.refund_amount > 0
    ).order_by(Dispute.resolved_at.desc()).first()

    if dispute:
        response_data.credit_note_id = f"CN-{str(dispute.id).split('-')[0].upper()}"
        response_data.credit_note_amount = dispute.refund_amount
        response_data.credit_note_reason = dispute.admin_notes or "Refund Processed"
        response_data.credit_note_date = dispute.resolved_at

    return response_data

@router.post("/{order_id}/accept", response_model=OrderResponse)
def accept_order(
    order_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Seller accepts the order."""
    return order_service.update_order_status(db, order_id, "ACCEPTED")

@router.post("/{order_id}/confirm-delivery", response_model=OrderResponse)
def confirm_delivery(
    order_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Buyer confirms delivery, releasing escrow funds to the seller and transporter."""
    from app.models.order import Order, OrderStatus
    from app.models.delivery import DeliveryStatus
    from app.services.wallet_service import wallet_service
    from app.services.notification_service import notification_service

    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    if order.buyer_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the buyer can confirm delivery")
        
    if order.status != OrderStatus.DELIVERED.value:
        raise HTTPException(status_code=400, detail="Order must be in DELIVERED state to confirm")
        
    # Check for open disputes
    from app.models.dispute import Dispute
    open_dispute = db.query(Dispute).filter(
        Dispute.order_id == order_id, 
        Dispute.status.in_(["OPEN", "IN_REVIEW", "ESCALATED"])
    ).first()
    
    if open_dispute:
        raise HTTPException(status_code=400, detail="Cannot confirm delivery while a dispute is active")

    # Release escrow funds
    wallet_service.credit_wallet(db, order_id)
    success = wallet_service.release_escrow_funds(db, order_id)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to release escrow funds. Please contact support.")

    # Update statuses
    order.status = OrderStatus.CONFIRMED.value
    if order.delivery:
        order.delivery.status = DeliveryStatus.CONFIRMED.value
        
    db.commit()

    # Notify Seller
    if order.listing and order.listing.seller_user_id:
        notification_service.emit_notification(
            db, 
            order.listing.seller_user_id, 
            f"Success! Buyer confirmed delivery for '{order.listing.title}'. Your funds have been released to your wallet.", 
            "DELIVERY_CONFIRMED", 
            f"/dashboard/orders/{order.id}"
        )
        
    # Notify Transporter
    if order.delivery and order.delivery.transporter_id:
        from app.models.transporter import TransporterProfile
        transporter = db.query(TransporterProfile).filter(TransporterProfile.id == order.delivery.transporter_id).first()
        if transporter and transporter.user_id:
            notification_service.emit_notification(
                db, 
                transporter.user_id, 
                f"Delivery confirmed for order #{str(order.id)[:8].upper()}. Your earnings have been released to your wallet!", 
                "DELIVERY_CONFIRMED", 
                f"/transporter-dashboard/jobs/{order.id}"
            )
            
    # Update and return response model
    return get_order(order_id, db, current_user)



