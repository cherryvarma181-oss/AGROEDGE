from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from app.api import dependencies
from app.models.user import User
from app.models.transporter import TransporterProfile, KYCStatus
from app.schemas.transporter import TransporterCreate, TransporterResponse, TransporterKYCUpdate, TransporterProfileUpdate
from app.services.transporter_service import transporter_service

router = APIRouter()

@router.post("/register", response_model=TransporterResponse)
def register_transporter(
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user),
    transporter_in: TransporterCreate = None
):
    """Register current user as a transporter."""
    if current_user.transporter_profile:
        raise HTTPException(status_code=400, detail="User already has a transporter profile.")
    # Extract identity fields
    transporter_data = transporter_in.dict()
    identity_fields = [
        "first_name", "middle_name", "last_name", "gender", "date_of_birth",
        "country", "state", "district", "village"
    ]
    
    for field in identity_fields:
        if field in transporter_data:
            val = transporter_data.pop(field)
            if val is not None:
                if hasattr(val, "value"):
                    val = val.value
                setattr(current_user, field, val)
    
    db_transporter = TransporterProfile(user_id=current_user.id, **transporter_data)
    db.add(db_transporter)
    db.commit()
    db.refresh(db_transporter)
    return db_transporter

@router.get("/profile", response_model=TransporterResponse)
def get_transporter_profile(current_user: User = Depends(dependencies.get_current_user)):
    """Fetch profile for current transporter."""
    if not current_user.transporter_profile:
        raise HTTPException(status_code=404, detail="Transporter profile not found")
    return current_user.transporter_profile

@router.patch("/kyc", response_model=TransporterResponse)
def update_kyc(
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user),
    kyc_in: TransporterKYCUpdate = None
):
    """Update transporter KYC details."""
    # Logic to be implemented
    pass
