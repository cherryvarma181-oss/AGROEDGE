from sqlalchemy.orm import Session, joinedload
from app.models.buyer_requirement import BuyerRequirement
from app.schemas.market import RequirementCreate, RequirementFilter
from typing import List

class RequirementRepository:
    def create(self, db: Session, buyer_id: int, obj_in: RequirementCreate) -> BuyerRequirement:
        db_obj = BuyerRequirement(
            buyer_id=buyer_id,
            **obj_in.model_dump()
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def get_all(self, db: Session, filters: RequirementFilter, skip: int = 0, limit: int = 50) -> List[BuyerRequirement]:
        query = db.query(BuyerRequirement).options(joinedload(BuyerRequirement.buyer))
        if filters.crop_name:
            query = query.filter(BuyerRequirement.crop_name.ilike(f"%{filters.crop_name}%"))
        if filters.status:
            query = query.filter(BuyerRequirement.status == filters.status)
        
        results = query.order_by(BuyerRequirement.created_at.desc()).offset(skip).limit(limit).all()
        
        # Populate buyer details for the schema
        for res in results:
            if res.buyer:
                res.buyer_name = res.buyer.full_name
                res.buyer_mobile = res.buyer.mobile_number
        
        return results

    def get_by_buyer(self, db: Session, buyer_id: int, skip: int = 0, limit: int = 50) -> List[BuyerRequirement]:
        results = db.query(BuyerRequirement).options(joinedload(BuyerRequirement.buyer)).filter(BuyerRequirement.buyer_id == buyer_id).order_by(BuyerRequirement.created_at.desc()).offset(skip).limit(limit).all()
        for res in results:
            if res.buyer:
                res.buyer_name = res.buyer.full_name
                res.buyer_mobile = res.buyer.mobile_number
        return results

requirement_repository = RequirementRepository()
