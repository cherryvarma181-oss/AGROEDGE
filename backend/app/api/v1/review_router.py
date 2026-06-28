from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import List
from uuid import UUID

from app.api import dependencies
from app.models.review import Review
from app.models.user import User
from app.models.farmer import Farmer
from app.models.buyer import Buyer
from app.models.seller import Seller
from app.schemas.review import ReviewOut

router = APIRouter()

def populate_review_names(reviews, db: Session = None):
    for r in reviews:
        if r.reviewer:
            r.reviewer_username = r.reviewer.username
            r.reviewer_name = r.reviewer.computed_full_name
        if r.reviewee:
            r.reviewee_name = r.reviewee.computed_full_name
    return reviews

@router.get("/me", response_model=List[ReviewOut])
def get_my_received_reviews(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch all reviews received by the current user."""
    reviews = db.query(Review).options(
        joinedload(Review.reviewer).joinedload(User.farmer_profile),
        joinedload(Review.reviewer).joinedload(User.seller_profile),
        joinedload(Review.reviewer).joinedload(User.buyer_profile),
        joinedload(Review.reviewer).joinedload(User.transporter_profile),
        joinedload(Review.reviewee).joinedload(User.farmer_profile),
        joinedload(Review.reviewee).joinedload(User.seller_profile),
        joinedload(Review.reviewee).joinedload(User.buyer_profile),
        joinedload(Review.reviewee).joinedload(User.transporter_profile)
    ).filter(Review.reviewee_id == current_user.id).order_by(Review.created_at.desc()).offset(skip).limit(limit).all()
    return populate_review_names(reviews)

@router.get("/given/me", response_model=List[ReviewOut])
def get_my_given_reviews(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch all reviews given by the current user."""
    reviews = db.query(Review).options(
        joinedload(Review.reviewer).joinedload(User.farmer_profile),
        joinedload(Review.reviewer).joinedload(User.seller_profile),
        joinedload(Review.reviewer).joinedload(User.buyer_profile),
        joinedload(Review.reviewer).joinedload(User.transporter_profile),
        joinedload(Review.reviewee).joinedload(User.farmer_profile),
        joinedload(Review.reviewee).joinedload(User.seller_profile),
        joinedload(Review.reviewee).joinedload(User.buyer_profile),
        joinedload(Review.reviewee).joinedload(User.transporter_profile)
    ).filter(Review.reviewer_id == current_user.id).order_by(Review.created_at.desc()).offset(skip).limit(limit).all()
    return populate_review_names(reviews)

@router.get("/user/{user_id}", response_model=List[ReviewOut])
def get_user_reviews(
    user_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db)
):
    """Fetch all reviews received by a specific user (public)."""
    reviews = db.query(Review).options(
        joinedload(Review.reviewer).joinedload(User.farmer_profile),
        joinedload(Review.reviewer).joinedload(User.seller_profile),
        joinedload(Review.reviewer).joinedload(User.buyer_profile),
        joinedload(Review.reviewer).joinedload(User.transporter_profile),
        joinedload(Review.reviewee).joinedload(User.farmer_profile),
        joinedload(Review.reviewee).joinedload(User.seller_profile),
        joinedload(Review.reviewee).joinedload(User.buyer_profile),
        joinedload(Review.reviewee).joinedload(User.transporter_profile)
    ).filter(Review.reviewee_id == user_id).order_by(Review.created_at.desc()).offset(skip).limit(limit).all()
    return populate_review_names(reviews)
