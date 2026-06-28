from sqlalchemy.orm import Session
from app.repositories.requirement_repository import requirement_repository
from app.schemas.market import RequirementCreate, RequirementFilter
from app.models.listing import Listing, ListingStatusEnum
from app.services.notification_service import notification_service
from app.models.farmer import Farmer
from app.models.buyer_requirement import BuyerRequirement
from typing import List

class MarketService:
    def create_requirement(self, db: Session, buyer_id: int, req_in: RequirementCreate) -> BuyerRequirement:
        requirement = requirement_repository.create(db, buyer_id, req_in)
        
        # Task 5: Notify relevant farmers
        # Find farmers who have crops or listings similar to this requirement
        # For simplicity, we can notify farmers who have active listings or experience with this crop
        farmers_to_notify = db.query(Farmer.user_id).distinct().all()
        # In a real app, we'd filter this. For now, let's keep it simple as requested.
        
        for (farmer_user_id,) in farmers_to_notify:
            notification_service.emit_notification(
                db,
                farmer_user_id,
                f"New Demand: A buyer is looking for {requirement.crop_name} ({requirement.quantity} {requirement.unit})",
                "NEW_DEMAND",
                "/farmer-dashboard?tab=demand"
            )
            
        return requirement

    def get_matches(self, db: Session, requirement: BuyerRequirement) -> List[Listing]:
        # Task 6: Simple Matching
        return db.query(Listing).filter(
            Listing.status == ListingStatusEnum.ACTIVE,
            Listing.title.ilike(f"%{requirement.crop_name}%")
        ).all()

market_service = MarketService()
