from sqlalchemy.orm import Session
from typing import List, Optional, Any
from uuid import UUID
from datetime import datetime, timezone, timedelta
from app.repositories.auction_repo import auction_repo
from app.services.notification_service import notification_service
from app.models.auction_winner import AuctionWinner
from app.models.listing import Listing as ListingModel

class AuctionService:
    def trigger_auction_failover(self, db: Session, listing_id: UUID, current_rank: int):
        """Moves auction to the next rank if current winner times out or declines."""
        from app.models.bid import Bid as BidModel
        from sqlalchemy import cast, Numeric
        
        # Get next bidder in rank
        next_bidder = db.query(BidModel).filter(BidModel.listing_id == listing_id)\
            .order_by(cast(BidModel.amount, Numeric).desc(), BidModel.timestamp.asc())\
            .offset(current_rank).first()
            
        if next_bidder:
            # Create next rank winner entry
            new_winner = AuctionWinner(
                listing_id=listing_id,
                buyer_id=next_bidder.bidder_id,
                rank=current_rank + 1,
                bid_amount=next_bidder.amount,
                status="AWAITING_SELLER_REQUEST"
            )
            db.add(new_winner)
            notification_service.emit_notification(db, next_bidder.bidder_id, "You are next in line for the auction!", "AUCTION_UPDATE")
        else:
            # No more bidders
            listing = db.query(ListingModel).get(listing_id)
            if listing:
                listing.status = "EXPIRED"
        
        db.commit()

    def confirm_win(self, db: Session, listing_id: UUID, buyer_id: int):
        """Winner confirms acceptance of the auction win."""
        winner_entry = db.query(AuctionWinner).filter(
            AuctionWinner.listing_id == listing_id,
            AuctionWinner.buyer_id == buyer_id,
            AuctionWinner.status == "PENDING_BUYER_CONFIRMATION"
        ).first()
        
        if not winner_entry:
            return {"status": "error", "message": "No active win record found"}
            
        winner_entry.status = "BUYER_ACCEPTED"
        db.commit()
        return {"status": "success", "message": "Bid confirmed"}

auction_service = AuctionService()
