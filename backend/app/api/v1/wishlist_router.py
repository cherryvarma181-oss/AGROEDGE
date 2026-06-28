from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from app.api import dependencies
from app.models.listing import Listing as ListingModel
from app.models.wishlist import Wishlist as WishlistModel

router = APIRouter()

@router.post("/{listing_id}/toggle")
def toggle_wishlist(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Toggle a listing in the user's wishlist."""
    wish = db.query(WishlistModel).filter(
        WishlistModel.user_id == current_user.id,
        WishlistModel.listing_id == listing_id
    ).first()
    
    if wish:
        db.delete(wish)
        db.commit()
        return {"status": "removed", "is_wishlisted": False}
    else:
        new_wish = WishlistModel(user_id=current_user.id, listing_id=listing_id)
        db.add(new_wish)
        db.commit()
        return {"status": "added", "is_wishlisted": True}

@router.get("/")
def get_my_wishlist(
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Fetch user's wishlisted items."""
    wishlist_items = db.query(WishlistModel).filter(WishlistModel.user_id == current_user.id).all()
    listing_ids = [item.listing_id for item in wishlist_items]
    from sqlalchemy.orm import joinedload
    from app.models.product import Product as ProductModel
    return db.query(ListingModel).options(
        joinedload(ListingModel.product).joinedload(ProductModel.category),
        joinedload(ListingModel.category)
    ).filter(ListingModel.id.in_(listing_ids)).all()
