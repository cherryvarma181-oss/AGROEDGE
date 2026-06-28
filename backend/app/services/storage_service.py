import io
import os
import uuid
import logging
import boto3
from botocore.exceptions import ClientError
from app.core.config import settings
from fastapi import UploadFile
from PIL import Image

logger = logging.getLogger(__name__)

class StorageService:
    def __init__(self):
        # Retrieve settings with fallback to environment variables
        self.bucket_name = settings.AWS_S3_BUCKET_NAME or os.getenv("AWS_S3_BUCKET_NAME")
        self.access_key = settings.AWS_ACCESS_KEY or os.getenv("AWS_ACCESS_KEY")
        self.secret_key = settings.AWS_SECRET_KEY or os.getenv("AWS_SECRET_KEY")
        self.region = settings.AWS_REGION or os.getenv("AWS_REGION") or "ap-south-1"
        self.endpoint = settings.AWS_S3_ENDPOINT or os.getenv("AWS_S3_ENDPOINT") or "https://s3.ap-south-1.amazonaws.com"

        if not all([self.bucket_name, self.access_key, self.secret_key]):
            # Log warning or error but don't crash application startup if keys are not set yet
            logger.error("Missing required AWS S3 environment variables")
            self.s3_client = None
            return

        try:
            session = boto3.Session(
                aws_access_key_id=self.access_key,
                aws_secret_access_key=self.secret_key,
                region_name=self.region,
            )
            self.s3_client = session.client(
                "s3",
                endpoint_url=self.endpoint,
                config=boto3.session.Config(
                    signature_version="s3v4",
                    retries={"max_attempts": 3, "mode": "standard"},
                ),
            )
            # Ensure the bucket allows browser-side presigned PUT uploads
            self._apply_bucket_cors()
        except Exception as e:
            logger.error(f"Failed to initialize S3 client: {str(e)}", exc_info=True)
            self.s3_client = None

    def _apply_bucket_cors(self):
        """
        Sets a CORS configuration on the S3 bucket so browsers can PUT files
        directly via presigned URLs. Called once at startup.
        """
        if not self.s3_client:
            return
        cors_config = {
            "CORSRules": [
                {
                    "AllowedHeaders": ["*"],
                    "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
                    "AllowedOrigins": ["*"],
                    "ExposeHeaders": ["ETag"],
                    "MaxAgeSeconds": 3600,
                }
            ]
        }
        try:
            self.s3_client.put_bucket_cors(
                Bucket=self.bucket_name,
                CORSConfiguration=cors_config,
            )
            logger.info(f"S3 bucket CORS policy applied for '{self.bucket_name}'")
        except Exception as e:
            logger.warning(f"Could not apply bucket CORS policy (non-fatal): {str(e)}")

    def _compress_image(self, file_bytes: bytes, ext: str) -> bytes:
        try:
            image = Image.open(io.BytesIO(file_bytes))
            # Convert RGBA to RGB for JPEG
            if image.mode in ("RGBA", "P") and ext.lower() in [".jpg", ".jpeg"]:
                image = image.convert("RGB")
                
            # Resize if dimensions are too large to save space
            max_size = (1920, 1920)
            image.thumbnail(max_size, Image.Resampling.LANCZOS)
            
            output = io.BytesIO()
            fmt = "JPEG" if ext.lower() in [".jpg", ".jpeg"] else ("PNG" if ext.lower() == ".png" else "WEBP")
            
            if fmt in ["JPEG", "WEBP"]:
                image.save(output, format=fmt, optimize=True, quality=85)
            else:
                image.save(output, format=fmt, optimize=True)
                
            compressed_bytes = output.getvalue()
            logger.info(f"Compressed image from {len(file_bytes)} to {len(compressed_bytes)} bytes")
            return compressed_bytes
        except Exception as e:
            logger.warning(f"Image compression failed, using original bytes: {str(e)}")
            return file_bytes

    def upload_file(self, file: UploadFile, folder: str = "") -> str:
        """
        Uploads a FastAPI UploadFile to the AWS S3 bucket and returns the absolute public URL.
        """
        if not self.s3_client:
            raise ValueError("S3 client is not initialized due to missing configurations.")

        # Seek to beginning to ensure we read full file content
        file.file.seek(0)
        file_bytes = file.file.read()
        
        # Determine extension
        filename = file.filename or "file"
        ext = os.path.splitext(filename)[1].lower()
        if not ext:
            ext = ".jpg"  # default fallback
        
        content_type = file.content_type or "application/octet-stream"
        
        # Compress image
        if content_type.startswith("image/") and ext in [".jpg", ".jpeg", ".png", ".webp"]:
            file_bytes = self._compress_image(file_bytes, ext)
        
        # Generate unique filename
        unique_filename = f"{uuid.uuid4()}{ext}"
        
        # Construct object path
        object_name = f"{folder}/{unique_filename}" if folder else unique_filename
        
        try:
            self.s3_client.put_object(
                Bucket=self.bucket_name,
                Key=object_name,
                Body=file_bytes,
                ContentType=content_type,
            )
            # Generate public absolute URL
            file_url = f"{self.endpoint.rstrip('/')}/{self.bucket_name}/{object_name}"
            logger.info(f"Successfully uploaded file to S3: {file_url}")
            return file_url
        except Exception as e:
            logger.error(f"S3 file upload failed: {str(e)}", exc_info=True)
            raise

    def upload_bytes(self, file_bytes: bytes, filename: str, content_type: str = "application/octet-stream", folder: str = "") -> str:
        """
        Uploads raw file bytes to the AWS S3 bucket and returns the absolute public URL.
        """
        if not self.s3_client:
            raise ValueError("S3 client is not initialized due to missing configurations.")

        # Determine extension
        ext = os.path.splitext(filename)[1].lower()
        if not ext:
            ext = ".jpg"
            
        # Compress image
        if content_type.startswith("image/") and ext in [".jpg", ".jpeg", ".png", ".webp"]:
            file_bytes = self._compress_image(file_bytes, ext)
            
        # Generate unique filename
        unique_filename = f"{uuid.uuid4()}{ext}"
        
        # Construct object path
        object_name = f"{folder}/{unique_filename}" if folder else unique_filename
        
        try:
            self.s3_client.put_object(
                Bucket=self.bucket_name,
                Key=object_name,
                Body=file_bytes,
                ContentType=content_type,
            )
            # Generate public absolute URL
            file_url = f"{self.endpoint.rstrip('/')}/{self.bucket_name}/{object_name}"
            logger.info(f"Successfully uploaded bytes to S3: {file_url}")
            return file_url
        except Exception as e:
            logger.error(f"S3 bytes upload failed: {str(e)}", exc_info=True)
            raise

    def generate_presigned_put_url(self, filename: str, content_type: str = "application/octet-stream", folder: str = "", expiration: int = 3600) -> dict:
        """
        Generates a presigned URL to allow client-side PUT uploads directly to S3.
        Returns a dict containing the upload URL and the final public URL.
        """
        if not self.s3_client:
            raise ValueError("S3 client is not initialized due to missing configurations.")

        ext = os.path.splitext(filename)[1].lower()
        if not ext:
            ext = ".jpg"
            
        unique_filename = f"{uuid.uuid4()}{ext}"
        object_name = f"{folder}/{unique_filename}" if folder else unique_filename

        try:
            presigned_url = self.s3_client.generate_presigned_url(
                'put_object',
                Params={
                    'Bucket': self.bucket_name,
                    'Key': object_name,
                    'ContentType': content_type
                },
                ExpiresIn=expiration
            )
            
            public_url = f"{self.endpoint.rstrip('/')}/{self.bucket_name}/{object_name}"
            
            return {
                "uploadUrl": presigned_url,
                "publicUrl": public_url
            }
        except ClientError as e:
            logger.error(f"Failed to generate presigned URL: {str(e)}", exc_info=True)
            raise

# Singleton instance for application-wide reuse
storage_service = StorageService()
