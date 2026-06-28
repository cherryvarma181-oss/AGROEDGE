from pydantic import BaseModel
from typing import List

class PresignedUrlRequestItem(BaseModel):
    filename: str
    content_type: str

class PresignedUrlRequest(BaseModel):
    files: List[PresignedUrlRequestItem]

class PresignedUrlResponseItem(BaseModel):
    filename: str
    uploadUrl: str
    publicUrl: str

class PresignedUrlResponse(BaseModel):
    urls: List[PresignedUrlResponseItem]
