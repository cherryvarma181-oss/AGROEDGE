from sqlalchemy import Column, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from app.db.session import Base

class AppSetting(Base):
    __tablename__ = "app_settings"

    key = Column(String, primary_key=True, index=True)
    value = Column(String, nullable=True) # Changed to nullable since we might only use config_payload
    config_payload = Column(JSONB, nullable=True) # Structured config
    description = Column(Text, nullable=True)

    def __repr__(self):
        return f"<AppSetting(key='{self.key}', value='{self.value}')>"
