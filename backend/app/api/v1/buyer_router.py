from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from app.api import dependencies
from app.services.buyer_service import buyer_service
from app.models.buyer import Buyer as BuyerModel
from app.schemas.buyer import BuyerResponse, BuyerCreate, BuyerUpdate
from app.schemas.buyer_address import BuyerAddressResponse, BuyerAddressCreate, BuyerAddressUpdate
from app.models.user import User as UserModel
import os
import uuid

router = APIRouter()

@router.post("/profile", response_model=BuyerResponse)
def create_buyer_profile(
    *,
    db: Session = Depends(dependencies.get_db),
    buyer_in: BuyerCreate,
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    """
    Create a new buyer profile for the current user.
    """
    if "buyer" not in current_user.roles:
        raise HTTPException(
            status_code=400,
            detail="Only users with the 'buyer' role can create a buyer profile."
        )
    
    if current_user.buyer_profile:
        raise HTTPException(
            status_code=400,
            detail="Buyer profile already exists for this user."
        )
    
    return buyer_service.create_profile(db, buyer_in, current_user.id)

@router.get("/profile", response_model=Optional[BuyerResponse])
def get_buyer_profile(
    *,
    db: Session = Depends(dependencies.get_db),
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    """
    Get the buyer profile for the current user.
    """
    if not current_user.roles or "buyer" not in current_user.roles:
        return None
    profile = buyer_service.get_profile(db, current_user.id)
    
    # Senior Dev UX enhancement: Seamless role switching
    # If the user already has their base universal identity (from another role like Farmer),
    # we auto-instantiate the Buyer profile so they don't have to fill out the form again.
    if not profile and current_user.first_name and current_user.last_name:
        from app.models.buyer import Buyer
        profile = Buyer(
            user_id=current_user.id, 
            profile_status="Pending" if not current_user.id_verified else "Completed"
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
        
    return profile

@router.put("/profile", response_model=BuyerResponse)
def update_buyer_profile(
    *,
    db: Session = Depends(dependencies.get_db),
    buyer_in: BuyerUpdate,
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    """
    Update the current user's buyer profile.
    """
    return buyer_service.update_profile(db, current_user.id, buyer_in)

@router.post("/upload-id")
def upload_id_document(
    file: UploadFile = File(...),
    db: Session = Depends(dependencies.get_db),
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    """
    Upload an ID document for the buyer.
    """
    buyer = buyer_service.get_profile(db, current_user.id)
    if not buyer:
        raise HTTPException(status_code=404, detail="Buyer profile not found")
    
    file_url = buyer_service.save_upload(file, folder="buyer_ids")
    buyer.id_document_url = file_url
    db.add(buyer)
    db.commit()
    return {"url": file_url}

@router.post("/verify-face")
async def verify_face(
    photo: UploadFile = File(...),
    selfie: UploadFile = File(...),
    db: Session = Depends(dependencies.get_db),
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    """
    Compare ID photo and selfie for buyer.
    """
    photo_bytes = await photo.read()
    selfie_bytes = await selfie.read()
    
    return await buyer_service.verify_face(
        db, 
        current_user.id, 
        photo_bytes, 
        selfie_bytes,
        photo_filename=photo.filename,
        selfie_filename=selfie.filename
    )

@router.get("/addresses", response_model=List[BuyerAddressResponse])
def get_addresses(
    db: Session = Depends(dependencies.get_db),
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    return buyer_service.get_addresses(db, current_user.id)

@router.post("/addresses", response_model=BuyerAddressResponse)
def add_address(
    address_in: BuyerAddressCreate,
    db: Session = Depends(dependencies.get_db),
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    return buyer_service.add_address(db, current_user.id, address_in)

@router.put("/addresses/{address_id}", response_model=BuyerAddressResponse)
def update_address(
    address_id: uuid.UUID,
    address_in: BuyerAddressUpdate,
    db: Session = Depends(dependencies.get_db),
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    return buyer_service.update_address(db, current_user.id, address_id, address_in)

@router.delete("/addresses/{address_id}")
def delete_address(
    address_id: uuid.UUID,
    db: Session = Depends(dependencies.get_db),
    current_user: UserModel = Depends(dependencies.get_current_user)
):
    buyer_service.delete_address(db, current_user.id, address_id)
    return {"status": "success"}
