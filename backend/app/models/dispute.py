from sqlalchemy import (
    Column, Integer, String, Boolean, Text, DateTime,
    DECIMAL, ForeignKey, Enum as SAEnum
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
import enum
from app.db.session import Base


# ─────────────────────────────────────────────
# Enums
# ─────────────────────────────────────────────

class IssueType(str, enum.Enum):
    QUALITY_DEFECT        = "QUALITY_DEFECT"
    QUANTITY_MISMATCH     = "QUANTITY_MISMATCH"
    ITEM_NOT_AS_DESCRIBED = "ITEM_NOT_AS_DESCRIBED"
    NON_DELIVERY          = "NON_DELIVERY"
    TRANSIT_DAMAGE        = "TRANSIT_DAMAGE"
    RETURN_ABUSE          = "RETURN_ABUSE"
    PAYMENT_DISPUTE       = "PAYMENT_DISPUTE"
    PLATFORM_ERROR        = "PLATFORM_ERROR"

class DisputeSeverity(str, enum.Enum):
    LOW    = "LOW"
    MEDIUM = "MEDIUM"
    HIGH   = "HIGH"

class DisputeStatus(str, enum.Enum):
    OPEN                     = "OPEN"
    COUNTER_EVIDENCE_PENDING = "COUNTER_EVIDENCE_PENDING"
    UNDER_REVIEW             = "UNDER_REVIEW"
    APPEAL                   = "APPEAL"
    RESOLVED_REFUNDED        = "RESOLVED_REFUNDED"
    RESOLVED_REJECTED        = "RESOLVED_REJECTED"
    RESOLVED_PARTIAL         = "RESOLVED_PARTIAL"
    ESCALATED                = "ESCALATED"
    CLOSED                   = "CLOSED"

class DisputeResolution(str, enum.Enum):
    FULL_REFUND    = "FULL_REFUND"
    PARTIAL_REFUND = "PARTIAL_REFUND"
    REJECTED       = "REJECTED"
    APPEAL_PENDING = "APPEAL_PENDING"

class EvidenceFileType(str, enum.Enum):
    IMAGE    = "IMAGE"
    VIDEO    = "VIDEO"
    DOCUMENT = "DOCUMENT"
    AUDIO    = "AUDIO"

class AuditAction(str, enum.Enum):
    STATUS_CHANGED   = "STATUS_CHANGED"
    EVIDENCE_UPLOADED= "EVIDENCE_UPLOADED"
    ADMIN_DECISION   = "ADMIN_DECISION"
    APPEAL_FILED     = "APPEAL_FILED"
    WALLET_FROZEN    = "WALLET_FROZEN"
    WALLET_RELEASED  = "WALLET_RELEASED"
    CLAWBACK_EXECUTED= "CLAWBACK_EXECUTED"
    SLA_BREACHED     = "SLA_BREACHED"
    MESSAGE_SENT     = "MESSAGE_SENT"
    ESCALATED        = "ESCALATED"


# ─────────────────────────────────────────────
# Dispute (Core)
# ─────────────────────────────────────────────

class Dispute(Base):
    __tablename__ = "disputes"

    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id         = Column(UUID(as_uuid=True), ForeignKey("orders.id", ondelete="SET NULL"), nullable=True, index=True)
    raised_by_id     = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    against_user_id  = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    issue_type       = Column(String, nullable=False)          # IssueType enum value
    severity         = Column(String, default="MEDIUM")        # DisputeSeverity
    tier             = Column(Integer, default=1)              # 1=Standard Admin, 2=Senior Admin
    status           = Column(String, default="OPEN", index=True)  # DisputeStatus
    resolution       = Column(String, nullable=True)           # DisputeResolution
    resolution_metadata = Column(JSONB, server_default='{}')   # Admin calculations

    refund_amount    = Column(DECIMAL(12, 2), nullable=True)   # Rs. actually refunded
    locked_amount    = Column(DECIMAL(12, 2), nullable=True)   # Rs. frozen in target wallet

    claimant_summary = Column(Text, nullable=True)             # Written description by claimant
    admin_notes      = Column(Text, nullable=True)             # Admin reason (mandatory before judgment)

    sla_deadline     = Column(DateTime(timezone=True), nullable=True)
    resolved_at      = Column(DateTime(timezone=True), nullable=True)
    appealed_at      = Column(DateTime(timezone=True), nullable=True)
    created_at       = Column(DateTime(timezone=True), server_default=func.now())
    updated_at       = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    order            = relationship("Order", backref="disputes")
    raised_by        = relationship("User", foreign_keys=[raised_by_id], backref="disputes_raised")
    against_user     = relationship("User", foreign_keys=[against_user_id], backref="disputes_against")
    evidence         = relationship("DisputeEvidence", back_populates="dispute", cascade="all, delete-orphan")
    messages         = relationship("DisputeMessage",  back_populates="dispute", cascade="all, delete-orphan")
    audit_logs       = relationship("DisputeAuditLog", back_populates="dispute", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Dispute(id='{self.id}', status='{self.status}', issue='{self.issue_type}')>"


# ─────────────────────────────────────────────
# Dispute Evidence
# ─────────────────────────────────────────────

class DisputeEvidence(Base):
    __tablename__ = "dispute_evidence"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    dispute_id   = Column(UUID(as_uuid=True), ForeignKey("disputes.id", ondelete="CASCADE"), nullable=False, index=True)
    submitted_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    role         = Column(String, nullable=False)   # "CLAIMANT" or "TARGET"
    file_url     = Column(String, nullable=False)
    file_type    = Column(String, nullable=False)   # EvidenceFileType
    metadata_    = Column(JSONB, server_default='{}') # GPS tags, EXIF, or AI OCR
    created_at   = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    dispute      = relationship("Dispute", back_populates="evidence")
    submitter    = relationship("User", foreign_keys=[submitted_by])

    def __repr__(self):
        return f"<DisputeEvidence(dispute_id='{self.dispute_id}', file_type='{self.file_type}')>"


# ─────────────────────────────────────────────
# Dispute Message (In-case chat thread)
# ─────────────────────────────────────────────

class DisputeMessage(Base):
    __tablename__ = "dispute_messages"

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    dispute_id = Column(UUID(as_uuid=True), ForeignKey("disputes.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id  = Column(Integer, ForeignKey("users.id"), nullable=True)
    message    = Column(Text, nullable=False)
    is_admin   = Column(Boolean, default=False)
    is_system  = Column(Boolean, default=False)   # Auto status messages
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    dispute    = relationship("Dispute", back_populates="messages")
    sender     = relationship("User", foreign_keys=[sender_id])

    def __repr__(self):
        return f"<DisputeMessage(dispute_id='{self.dispute_id}', is_admin={self.is_admin})>"


# ─────────────────────────────────────────────
# Dispute Audit Log (Immutable — append only)
# ─────────────────────────────────────────────

class DisputeAuditLog(Base):
    __tablename__ = "dispute_audit_logs"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    dispute_id   = Column(UUID(as_uuid=True), ForeignKey("disputes.id"), nullable=False, index=True)
    action       = Column(String, nullable=False)   # AuditAction enum value
    performed_by = Column(Integer, ForeignKey("users.id"), nullable=True)   # NULL = system
    old_value    = Column(JSONB, nullable=True)
    new_value    = Column(JSONB, nullable=True)
    ip_address   = Column(String, nullable=True)
    created_at   = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    dispute      = relationship("Dispute", back_populates="audit_logs")
    performed_by_user = relationship("User", foreign_keys=[performed_by])

    def __repr__(self):
        return f"<DisputeAuditLog(dispute_id='{self.dispute_id}', action='{self.action}')>"
