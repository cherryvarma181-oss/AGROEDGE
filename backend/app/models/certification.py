from sqlalchemy import Column, String, Integer, Boolean, ForeignKey, DateTime, Text, Date
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, ARRAY, JSONB
import uuid
from app.db.session import Base


class CertificationStatus:
    PENDING = "PENDING"
    VALID = "VALID"
    REJECTED = "REJECTED"
    EXPIRED = "EXPIRED"


class CertificationType:
    ORGANIC = "Organic"
    GLOBAL_GAP = "Global GAP"
    LAB_REPORT = "Lab / Residue Report"
    FSSAI = "FSSAI"
    SOIL_TEST = "Soil Test Report"
    WATER_QUALITY = "Water Quality Report"
    TRAINING = "Training Certificate"
    OTHER = "Other"


CERT_TYPES = [
    CertificationType.ORGANIC,
    CertificationType.GLOBAL_GAP,
    CertificationType.LAB_REPORT,
    CertificationType.FSSAI,
    CertificationType.SOIL_TEST,
    CertificationType.WATER_QUALITY,
    CertificationType.TRAINING,
    CertificationType.OTHER,
]

# Types that require a valid certificate when listing
CERT_GATED_FARMING_TYPES = {
    "Organic": CertificationType.ORGANIC,
    "Natural Farming": CertificationType.ORGANIC, # Often same organic cert or similar
    "Chemical-Free (Declared)": CertificationType.LAB_REPORT,
    "Global GAP": CertificationType.GLOBAL_GAP,
}


class Certification(Base):
    __tablename__ = "certifications"

    cert_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    farmer_id = Column(UUID(as_uuid=True), ForeignKey("farmers.farmer_id", ondelete="CASCADE"), nullable=True)
    seller_id = Column(UUID(as_uuid=True), ForeignKey("sellers.seller_id", ondelete="CASCADE"), nullable=True)

    # ── What type of certificate ──
    cert_type = Column(String, nullable=False)           # Organic / Global GAP / etc.
    cert_name = Column(String, nullable=True)            # Custom name if 'Other'
    cert_number = Column(String, nullable=True)          # Official certificate number/ID
    issuer = Column(String, nullable=False)              # Issuing authority name

    # ── Crop coverage ──
    applies_to_all_crops = Column(Boolean, default=True, nullable=False)
    crop_names = Column(JSONB, nullable=True)   # Array of strings: '["Tomato", "Rice"]'
    metadata_ = Column(JSONB, server_default='{}') # Specific details from certification body

    # ── Date fields ──
    issue_date = Column(Date, nullable=False)
    is_non_expirable = Column(Boolean, default=False, nullable=False)  # Lifetime certs
    expiry_date = Column(Date, nullable=True)   # NULL when is_non_expirable=True

    # ── File ──
    file_url = Column(String, nullable=False)

    # ── Admin review ──
    status = Column(String, default=CertificationStatus.PENDING, nullable=False)
    admin_notes = Column(Text, nullable=True)
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)

    # ── Timestamps ──
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # ── Relationships ──
    farmer = relationship("Farmer", back_populates="certifications")
    seller = relationship("Seller", back_populates="certifications")
    reviewer = relationship("User", foreign_keys=[reviewed_by])
