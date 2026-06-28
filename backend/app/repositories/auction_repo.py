from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from app.models.auction_winner import AuctionWinner
from app.models.participation_fee import ParticipationFee

class AuctionRepository:
    def get_active_winner(self, db: Session, listing_id: UUID) -> Optional[AuctionWinner]:
        return db.query(AuctionWinner).filter(
            AuctionWinner.listing_id == listing_id,
            AuctionWinner.status != "EXPIRED"
        ).order_by(AuctionWinner.rank.asc()).first()

    def get_participation_fee(self, db: Session, listing_id: UUID, buyer_id: int) -> Optional[ParticipationFee]:
        return db.query(ParticipationFee).filter(
            ParticipationFee.listing_id == listing_id,
            ParticipationFee.buyer_id == buyer_id,
            ParticipationFee.status == "PAID"
        ).first()

    def create_winner(self, db: Session, obj_in: dict) -> AuctionWinner:
        db_obj = AuctionWinner(**obj_in)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

auction_repo = AuctionRepository()
