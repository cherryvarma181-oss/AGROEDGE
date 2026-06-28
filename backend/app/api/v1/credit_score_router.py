from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from pydantic import BaseModel

from app.api.dependencies import get_db, get_current_user, get_current_admin
from app.models.user import User
from app.models.setting import AppSetting
from app.services.credit_score_service import credit_score_service

router = APIRouter()

class SettingUpdate(BaseModel):
    key: str
    value: str
    description: str = None

@router.get("/my-score")
def get_my_credit_score(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    score = credit_score_service.get_user_score(db, current_user.id)
    return {"score": score.score, "level": score.level, "last_updated": score.last_updated}

@router.get("/my-history")
def get_my_credit_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    history = credit_score_service.get_user_history(db, current_user.id)
    return [
        {
            "id": log.id,
            "old_score": log.old_score,
            "new_score": log.new_score,
            "points_changed": log.new_score - log.old_score,
            "reason": log.reason,
            "timestamp": log.timestamp
        }
        for log in history
    ]

@router.get("/admin/configs", dependencies=[Depends(get_current_admin)])
def get_credit_score_configs(db: Session = Depends(get_db)):
    """Fetch all Trust Score related settings"""
    settings = db.query(AppSetting).filter(AppSetting.key.like("TRUST_SCORE_%")).all()
    return [{"key": s.key, "value": s.value, "description": s.description} for s in settings]

@router.put("/admin/configs", dependencies=[Depends(get_current_admin)])
def update_credit_score_config(update_data: SettingUpdate, db: Session = Depends(get_db)):
    """Update or create a specific point value config"""
    setting = db.query(AppSetting).filter(AppSetting.key == update_data.key).first()
    if setting:
        setting.value = str(update_data.value)
        if update_data.description:
            setting.description = update_data.description
    else:
        setting = AppSetting(
            key=update_data.key,
            value=str(update_data.value),
            description=update_data.description or "Configured via Admin Panel"
        )
        db.add(setting)
    
    db.commit()
    return {"message": "Config updated successfully", "key": setting.key, "value": setting.value}
