from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.orm import Session
from typing import Any, Optional

from app.api.dependencies import get_db, get_current_verified_user
from app.api import dependencies
from app.schemas.farmer import FarmerCreate, FarmerUpdate, FarmerResponse
from app.services.farmer_service import farmer_service
from app.models.user import User

router = APIRouter()

@router.post("/", response_model=FarmerResponse, response_model_exclude_none=True)
def create_farmer_profile(
    *,
    db: Session = Depends(get_db),
    farmer_in: FarmerCreate,
    current_user: User = Depends(get_current_verified_user)
) -> Any:
    """
    Create a new farmer profile for the current user.
    """
    return farmer_service.create_profile(db, farmer_in, current_user.id)

@router.get("/me", response_model=Optional[FarmerResponse], response_model_exclude_none=True)
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """
    Get the current user's farmer profile.
    """
    profile = farmer_service.get_current_farmer(db, current_user.id)
    # Remove console log to protect PII
    return profile

@router.put("/me", response_model=FarmerResponse, response_model_exclude_none=True)
def update_my_profile(
    *,
    db: Session = Depends(get_db),
    farmer_in: FarmerUpdate,
    current_user: User = Depends(get_current_verified_user)
) -> Any:
    """
    Update the current user's farmer profile.
    """
    return farmer_service.update_profile(db, current_user.id, farmer_in)

@router.post("/verify-face")
async def verify_face(
    photo: UploadFile = File(..., description="Uploaded ID / reference photo of the farmer"),
    selfie: UploadFile = File(..., description="Live camera selfie capture"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_verified_user)
) -> Any:
    """
    Compare two face images using the FACERECO API.
    Persists photo_verified=True in the DB if faces match.
    """
    photo_bytes = await photo.read()
    selfie_bytes = await selfie.read()
    return await farmer_service.verify_face(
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
    Delete the current user's farmer profile.
    """
    farmer_service.delete_profile(db, current_user.id)
    return {"message": "Farmer profile deleted successfully"}
