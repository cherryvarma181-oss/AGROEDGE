from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from app.api import dependencies
from app.models.user import User as UserModel
from app.models.buyer_requirement import BuyerRequirement
from app.schemas.market import RequirementCreate, RequirementResponse, RequirementFilter
from app.services.market_service import market_service
from app.repositories.requirement_repository import requirement_repository

router = APIRouter()

@router.post("", response_model=RequirementResponse)
def create_requirement(
    req_in: RequirementCreate,
    current_user: UserModel = Depends(dependencies.get_current_user),
    db: Session = Depends(dependencies.get_db)
):
    if "buyer" not in current_user.roles:
        raise HTTPException(status_code=403, detail="Only buyers can post requirements")
    return market_service.create_requirement(db, current_user.id, req_in)

@router.get("", response_model=List[RequirementResponse])
def get_requirements(
    crop_name: str = Query(None),
    status: str = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db)
):
    filters = RequirementFilter(crop_name=crop_name, status=status)
    return requirement_repository.get_all(db, filters, skip=skip, limit=limit)

@router.get("/my", response_model=List[RequirementResponse])
def get_my_requirements(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: UserModel = Depends(dependencies.get_current_user),
    db: Session = Depends(dependencies.get_db)
):
    return requirement_repository.get_by_buyer(db, current_user.id, skip=skip, limit=limit)

@router.get("/{requirement_id}/matches")
def get_requirement_matches(
    requirement_id: UUID,
    db: Session = Depends(dependencies.get_db)
):
    req = db.query(BuyerRequirement).filter(BuyerRequirement.id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")
    return market_service.get_matches(db, req)

@router.get("/{requirement_id}", response_model=RequirementResponse)
def get_requirement(
    requirement_id: UUID,
    db: Session = Depends(dependencies.get_db)
):
    req = db.query(BuyerRequirement).filter(BuyerRequirement.id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")
    return req

@router.delete("/{requirement_id}")
def delete_requirement(
    requirement_id: UUID,
    current_user: UserModel = Depends(dependencies.get_current_user),
    db: Session = Depends(dependencies.get_db)
):
    req = db.query(BuyerRequirement).filter(BuyerRequirement.id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")
    if req.buyer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
    
    db.delete(req)
    db.commit()
    return {"status": "success"}
