# pyrefly: ignore [missing-import]
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List, Optional

class Settings(BaseSettings):
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "CropManagement"
    DATABASE_URL: str
    SECRET_KEY: str
    ENCRYPTION_KEY: str
    ENV: str = "development"
    FACERECO_API_URL: str
    
    # Token Settings
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # Razorpay Keys (Should be in .env)
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    
    # Brevo Email Keys
    BREVO_API_KEY: str = ""
    SENDER_EMAIL: str = "vamsipoliparthi13@gmail.com"
    SENDER_NAME: str = "Crop Management Admin"
    
    # Google Maps API Key
    GOOGLE_MAPS_API_KEY: Optional[str] = None
    
    # Mapbox Access Token
    MAPBOX_ACCESS_TOKEN: Optional[str] = None
    
    # CORS setup — must be explicit origins (not "*") when allow_credentials=True
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]


    # Crop Intelligence API
    INTELLIGENCE_API_URL: str = ""

    # AWS S3 Configurations
    AWS_ACCESS_KEY: str = ""
    AWS_SECRET_KEY: str = ""
    AWS_REGION: str = "ap-south-1"
    AWS_S3_BUCKET_NAME: str = "vamancropscience-uploads"
    AWS_S3_ENDPOINT: str = "https://s3.ap-south-1.amazonaws.com"

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True, extra="ignore")

settings = Settings()

