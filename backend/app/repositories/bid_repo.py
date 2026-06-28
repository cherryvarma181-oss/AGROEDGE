from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from app.models.bid import Bid as BidModel

class BidRepository:
    def get_bids_by_listing(self, db: Session, listing_id: UUID, limit: int = 20):
        from sqlalchemy import cast, Numeric
        return db.query(BidModel).filter(BidModel.listing_id == listing_id)\
            .order_by(cast(BidModel.amount, Numeric).desc(), BidModel.timestamp.desc())\
            .limit(limit).all()

    def get_user_bids(self, db: Session, user_id: int):
        return db.query(BidModel).filter(BidModel.bidder_id == user_id).all()

    def create(self, db: Session, obj_in: dict) -> BidModel:
        db_obj = BidModel(**obj_in)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

bid_repo = BidRepository()
