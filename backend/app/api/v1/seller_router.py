from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import Any, Optional

from app.api.dependencies import get_db, get_current_verified_user
from app.api import dependencies
from app.schemas.seller import SellerCreate, SellerUpdate, SellerResponse, SellerPublicResponse
from uuid import UUID
from app.services.seller_service import seller_service
from app.models.user import User

router = APIRouter()

@router.post("/", response_model=SellerResponse)
def create_seller_profile(
    *,
    db: Session = Depends(get_db),
    seller_in: SellerCreate,
    current_user: User = Depends(get_current_verified_user)
) -> Any:
    """
    Create a new seller profile for the current user.
    """
    return seller_service.create_profile(db, seller_in, current_user.id)

@router.get("/me", response_model=Optional[SellerResponse], response_model_exclude_none=True)
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """
    Get the current user's seller profile.
    """
    profile = seller_service.get_current_seller(db, current_user.id)
    
    # Senior Dev UX enhancement: Seamless role switching
    # If the user already has their base universal identity (from another role like Farmer),
    # we auto-instantiate the Seller profile so they don't have to fill out the form again.
    if not profile and current_user.first_name and current_user.last_name:
        from app.models.seller import Seller
        profile = Seller(
            user_id=current_user.id, 
            profile_status="Pending" if not current_user.id_verified else "Completed"
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
        
    return profile

@router.put("/me", response_model=SellerResponse)
def update_my_profile(
    *,
    db: Session = Depends(get_db),
    seller_in: SellerUpdate,
    current_user: User = Depends(get_current_verified_user)
) -> Any:
    """
    Update the current user's seller profile.
    """
    return seller_service.update_profile(db, current_user.id, seller_in)

@router.post("/verify-face")
async def verify_face(
    photo: UploadFile = File(..., description="Uploaded ID / reference photo"),
    selfie: UploadFile = File(..., description="Live camera selfie capture"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_verified_user)
) -> Any:
    """
    Compare two face images using the FACERECO API.
    """
    photo_bytes = await photo.read()
    selfie_bytes = await selfie.read()
    return await seller_service.verify_face(
        db,
        current_user.id,
        photo_bytes,
        selfie_bytes,
        photo_filename=photo.filename or "photo.jpg",
        selfie_filename=selfie.filename or "selfie.jpg",
    )

@router.delete("/me", status_code=status.HTTP_200_OK)
def delete_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_verified_user)
):
    """
    Delete the current user's seller profile.
    """
    seller_service.delete_profile(db, current_user.id)
    return {"message": "Seller profile deleted successfully"}

@router.get("/{seller_id}", response_model=SellerPublicResponse, response_model_exclude_none=True)
def get_seller_profile_public(
    seller_id: UUID,
    db: Session = Depends(get_db)
) -> Any:
    """
    Get a seller profile for public view. 
    """
    profile = seller_service.get_seller(db, seller_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Seller profile not found")
    return profile
