from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from app.api import dependencies
from app.services.bid_service import bid_service
from app.schemas.listing_bid import Bid, BidCreate

router = APIRouter()

@router.get("/{listing_id}", response_model=List[Bid])
def get_bids(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db)
):
    """Fetch all bids for a specific listing."""
    return bid_service.get_listing_bids(db, listing_id)

@router.post("/{listing_id}", response_model=Bid)
def place_bid(
    listing_id: UUID,
    bid_in: BidCreate,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Place a new bid on a listing."""
    return bid_service.place_bid(db, listing_id, current_user, bid_in.amount, bid_in.auto_accept)

@router.get("/my/bids", response_model=List[Bid])
def get_my_bids(
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch current user's bids."""
    # To be implemented
    pass
