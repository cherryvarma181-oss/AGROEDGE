from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional, Any
from uuid import UUID

from app.api import dependencies
from app.services.listing_service import listing_service
from app.schemas.listing_bid import Listing, ListingCreate, ListingUpdate

router = APIRouter()

@router.get("/", response_model=List[Listing], response_model_exclude_none=True)
def get_listings(
    category_id: Optional[UUID] = None,
    transaction_mode: Optional[str] = None,
    price_type: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user_optional)
):
    """Fetch listings with optional filters. Defaults to ACTIVE status."""
    return listing_service.get_listings(db, category_id, transaction_mode, price_type, status, current_user)

@router.get("/my", response_model=List[Listing], response_model_exclude_none=True)
def get_my_listings(
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch listings belonging to the logged-in user."""
    # Logic to be moved to service in next iteration
    return listing_service.get_listings(db, status="ALL", current_user=current_user)

@router.get("/{listing_id}", response_model=Listing)
def get_listing(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user_optional)
):
    """Fetch a single listing detail."""
    # Logic to be moved to service
    from app.repositories.listing_repo import listing_repo
    db_listing = listing_repo.get_listing(db, listing_id)
    if not db_listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    listing_service.check_auction_expiry(db_listing, db)
    listing_service.populate_winner_info(db_listing, db, current_user)
    db_listing.is_verified = listing_service.check_listing_verification(db_listing, db)
    
    # Strip PII leak for non-owners
    if not current_user or current_user.id != db_listing.seller_user_id:
        db_listing.listing_orders = None
        
    return db_listing

@router.post("/", response_model=Listing)
def create_listing(
    listing_in: ListingCreate,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Create a new listing."""
    # This currently remains in market_router until fully migrated
    # But for the requested structure, we will implement it here eventually.
    pass
