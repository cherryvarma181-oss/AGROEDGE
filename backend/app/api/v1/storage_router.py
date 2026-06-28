from fastapi import APIRouter, Depends, HTTPException
from app.api import dependencies
from app.schemas.storage import PresignedUrlRequest, PresignedUrlResponse
from app.services.storage_service import storage_service

router = APIRouter()

@router.post("/presigned-urls", response_model=PresignedUrlResponse)
async def generate_presigned_urls(
    folder: str,
    request: PresignedUrlRequest,
    current_user = Depends(dependencies.get_current_user)
):
    """Generate presigned URLs for direct S3 uploads from the client."""
    results = []
    
    # Allow-list for folders to prevent arbitrary path uploads
    allowed_folders = ["profiles", "certifications", "documents", "disputes", "listings", "buyers"]
    if folder not in allowed_folders:
        raise HTTPException(status_code=400, detail="Invalid target folder")

    for file_req in request.files:
        try:
            url_data = storage_service.generate_presigned_put_url(
                filename=file_req.filename,
                content_type=file_req.content_type,
                folder=folder
            )
            results.append({
                "filename": file_req.filename,
                "uploadUrl": url_data["uploadUrl"],
                "publicUrl": url_data["publicUrl"]
            })
        except ValueError:
            raise HTTPException(status_code=500, detail="Storage service misconfigured")
        except Exception:
            raise HTTPException(status_code=500, detail="Failed to generate upload URL")
            
    return {"urls": results}
