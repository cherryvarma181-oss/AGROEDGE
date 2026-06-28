from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from sqlalchemy.orm import Session
from typing import Any
from app.api import dependencies
from app.models.user import User
from app.services.storage_service import storage_service

router = APIRouter()
from app.schemas.user import UserResponse

ALLOWED_UPLOAD_FOLDERS = [
    "profiles", "certifications", "documents", "disputes",
    "listings", "buyers", "delivery_proofs", "bank_documents"
]

@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    folder: str = Query(default="documents"),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """Universal file upload endpoint. Uploads to S3 and returns the public URL."""
    if folder not in ALLOWED_UPLOAD_FOLDERS:
        raise HTTPException(status_code=400, detail=f"Invalid folder. Allowed: {ALLOWED_UPLOAD_FOLDERS}")
    try:
        url = storage_service.upload_file(file, folder=folder)
        return {"url": url}
    except ValueError as e:
        raise HTTPException(status_code=503, detail="Storage service is not configured.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(dependencies.get_current_user)):
    """Fetch current logged-in user details."""
    return current_user

@router.patch("/me", response_model=UserResponse)
def update_profile(
    obj_in: dict,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Update user profile."""
    from datetime import datetime
    for field, value in obj_in.items():
        if hasattr(current_user, field):
            # Skip read-only properties to avoid AttributeError
            class_attr = getattr(User, field, None)
            if isinstance(class_attr, property) and class_attr.fset is None:
                continue
                
            # Handle empty strings and date_of_birth
            if value == "":
                value = None
            if field == "date_of_birth" and value:
                try:
                    # If it's a string, parse it to datetime
                    if isinstance(value, str):
                        value = datetime.fromisoformat(value.replace('Z', '+00:00'))
                except ValueError:
                    continue # Skip invalid dates
            setattr(current_user, field, value)
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return current_user



