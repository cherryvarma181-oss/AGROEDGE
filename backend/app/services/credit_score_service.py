from sqlalchemy.orm import Session
from app.models.credit_score import CreditScore
from app.models.credit_score_log import CreditScoreAuditLog
from app.models.setting import AppSetting
from app.core.sockets import manager
from datetime import datetime
import asyncio

class CreditScoreService:

    def get_setting_value(self, db: Session, key: str, default_value: int) -> int:
        setting = db.query(AppSetting).filter(AppSetting.key == key).first()
        if setting and setting.value.lstrip('-').isdigit():
            return int(setting.value)
        return default_value

    def _update_status_level(self, score: int) -> str:
        if score >= 90:
            return "Excellent"
        elif score >= 70:
            return "Trusted"
        else:
            return "At Risk"

    def adjust_score(self, db: Session, user_id: int, event_key: str, reason: str, default_points: int, reference_id: str = None) -> CreditScore:
        # 1. Fetch current score
        credit_score = db.query(CreditScore).filter(CreditScore.user_id == user_id).first()
        
        if not credit_score:
            credit_score = CreditScore(user_id=user_id, score=100, level="Excellent")
            db.add(credit_score)
            db.commit()
            db.refresh(credit_score)

        old_score = credit_score.score

        # 2. Fetch point value from settings or use default
        points_to_add = self.get_setting_value(db, event_key, default_points)

        # 3. Calculate new score (Capped 0-100)
        new_score = max(0, min(100, old_score + points_to_add))
        
        # 4. Update the DB record
        credit_score.score = new_score
        credit_score.level = self._update_status_level(new_score)
        
        # 5. Log the audit trail
        audit_log = CreditScoreAuditLog(
            user_id=user_id,
            old_score=old_score,
            new_score=new_score,
            reason=reason,
            reference_id=reference_id
        )
        db.add(audit_log)
        db.commit()
        db.refresh(credit_score)

        # 6. Emit real-time WebSocket event
        if old_score != new_score:
            message = {
                "type": "CREDIT_SCORE_UPDATE",
                "data": {
                    "user_id": user_id,
                    "old_score": old_score,
                    "new_score": new_score,
                    "points_changed": new_score - old_score,
                    "reason": reason,
                    "level": credit_score.level
                }
            }
            try:
                loop = manager.loop
                if loop and loop.is_running():
                    asyncio.run_coroutine_threadsafe(manager.send_to_user(message, str(user_id)), loop)
                else:
                    try:
                        active_loop = asyncio.get_running_loop()
                        active_loop.create_task(manager.send_to_user(message, str(user_id)))
                    except RuntimeError:
                        pass
            except Exception as e:
                # Log error but don't fail transaction if socket isn't connected
                print(f"Failed to emit socket event: {e}")

        return credit_score

    def get_user_score(self, db: Session, user_id: int) -> CreditScore:
        credit_score = db.query(CreditScore).filter(CreditScore.user_id == user_id).first()
        if not credit_score:
            credit_score = CreditScore(user_id=user_id, score=100, level="Excellent")
            db.add(credit_score)
            db.commit()
            db.refresh(credit_score)
        return credit_score

    def get_user_history(self, db: Session, user_id: int):
        return db.query(CreditScoreAuditLog).filter(CreditScoreAuditLog.user_id == user_id).order_by(CreditScoreAuditLog.timestamp.desc()).all()

credit_score_service = CreditScoreService()
