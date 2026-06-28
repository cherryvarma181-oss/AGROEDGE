from sqlalchemy.orm import Session
from fastapi import HTTPException
import httpx
from typing import Optional
from app.models.transporter import TransporterProfile, KYCStatus
from app.config.settings import settings

class TransporterService:
    def get_profile(self, db: Session, user_id: int) -> Optional[TransporterProfile]:
        return db.query(TransporterProfile).filter(TransporterProfile.user_id == user_id).first()

    async def verify_face(
        self, 
        db: Session, 
        user_id: int, 
        photo_bytes: bytes, 
        selfie_bytes: bytes, 
        photo_filename: str = "photo.jpg", 
        selfie_filename: str = "selfie.jpg"
    ) -> dict:
        transporter = self.get_profile(db, user_id)
        # Note: We allow transporter to be None for new users setting up their profile


        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(
                    settings.FACERECO_API_URL,
                    files={
                        "img1": (photo_filename, photo_bytes, "image/jpeg"),
                        "img2": (selfie_filename, selfie_bytes, "image/jpeg"),
                    },
                )

            # Robust error handling for 'No face' cases
            if response.status_code == 500:
                try:
                    error_data = response.json()
                    if error_data.get("no_face") or "no face" in str(response.text).lower():
                        return {
                            "matched": False,
                            "confidence": "0%",
                            "status": "Error",
                            "no_face": True,
                            "error_msg": "No face detected in one of the images.",
                            "is_verified": False,
                        }
                except:
                    pass

            response.raise_for_status()
            data = response.json()
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="Face recognition model is waking up. Please wait 1-2 mins and try again.")
        except httpx.HTTPStatusError as e:
            msg = str(e)
            try:
                # Attempt to extract detailed error message from API response
                detail = e.response.json().get("detail", msg)
                msg = detail
            except:
                pass
            return {
                "matched": False,
                "confidence": "0%",
                "status": "Error",
                "error_msg": msg,
                "is_verified": False
            }
        except Exception as e:
            return {
                "matched": False,
                "confidence": "0%",
                "status": "Error",
                "error_msg": str(e),
                "is_verified": False
            }

        matched = data.get("verified", False) is True
        confidence = data.get("confidence", "0%")
        status_text = data.get("status", "Match" if matched else "No Match")

        return {
            "matched": matched,
            "confidence": confidence,
            "status": status_text,
            "is_verified": matched,
            "distance": data.get("distance"),
        }

transporter_service = TransporterService()
