from sqlalchemy.orm import Session, joinedload, selectinload
from typing import List, Optional, Any
from uuid import UUID
from app.models.listing import Listing as ListingModel
from app.models.product import Product as ProductModel
from app.models.user import User as UserModel
from app.models.bid import Bid as BidModel
from app.models.wishlist import Wishlist as WishlistModel
from sqlalchemy import func

class ListingRepository:
    def get_listing(self, db: Session, listing_id: UUID) -> Optional[ListingModel]:
        return db.query(ListingModel).filter(ListingModel.id == listing_id).first()

    def get_listings_query(self, db: Session):
        return db.query(ListingModel).options(
            joinedload(ListingModel.product).joinedload(ProductModel.category),
            joinedload(ListingModel.seller).joinedload(UserModel.farmer_profile),
            joinedload(ListingModel.seller).joinedload(UserModel.seller_profile),
            joinedload(ListingModel.category),
            selectinload(ListingModel.bids)
        )

    def count_bids(self, db: Session, listing_id: UUID) -> int:
        return db.query(BidModel).filter(BidModel.listing_id == listing_id).count()

    def is_wishlisted(self, db: Session, user_id: int, listing_id: UUID) -> bool:
        return db.query(WishlistModel).filter(
            WishlistModel.user_id == user_id,
            WishlistModel.listing_id == listing_id
        ).first() is not None

    def create(self, db: Session, obj_in: dict) -> ListingModel:
        db_obj = ListingModel(**obj_in)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def update(self, db: Session, db_obj: ListingModel, obj_in: dict) -> ListingModel:
        for field, value in obj_in.items():
            setattr(db_obj, field, value)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def delete(self, db: Session, db_obj: ListingModel, soft_delete: bool = True):
        if soft_delete:
            db_obj.status = "DELETED"
            db.add(db_obj)
        else:
            db.delete(db_obj)
        db.commit()

listing_repo = ListingRepository()
