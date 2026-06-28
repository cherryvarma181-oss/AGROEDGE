from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.user import User as UserModel

class UserRepository:
    def get_by_id(self, db: Session, user_id: int) -> Optional[UserModel]:
        return db.query(UserModel).filter(UserModel.id == user_id).first()

    def get_by_email(self, db: Session, email: str) -> Optional[UserModel]:
        return db.query(UserModel).filter(UserModel.email == email).first()

    def get_by_mobile(self, db: Session, mobile: str) -> Optional[UserModel]:
        return db.query(UserModel).filter(UserModel.mobile_number == mobile).first()

user_repo = UserRepository()
