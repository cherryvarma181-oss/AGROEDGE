"""
dispute_router.py
=================
Dispute Management API — Vaman Platform

User endpoints:
  POST   /disputes/                          Raise a dispute
  GET    /disputes/my/                       My disputes
  GET    /disputes/{id}/                     Dispute detail
  POST   /disputes/{id}/evidence/            Upload evidence
  POST   /disputes/{id}/messages/            Send message
  POST   /disputes/{id}/appeal/              File appeal

Admin endpoints:
  GET    /disputes/admin/all/                All disputes (filterable)
  GET    /disputes/admin/stats/              KPI stats
  GET    /disputes/admin/{id}/               Full case detail
  PATCH  /disputes/admin/{id}/resolve/       Execute judgment
  POST   /disputes/admin/{id}/escalate/      Escalate to Tier 2
  POST   /disputes/admin/{id}/message/       Admin message
"""

import os
import uuid as uuid_pkg
from typing import Optional, List
from decimal import Decimal
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.api.dependencies import get_db, get_current_user
from app.models.user import User
from app.models.dispute import Dispute, DisputeEvidence, DisputeMessage, DisputeAuditLog
from app.services import dispute_service

router = APIRouter(prefix="/disputes", tags=["Disputes"])


# ─────────────────────────────────────────────────────────────
# Pydantic Schemas
# ─────────────────────────────────────────────────────────────

class RaiseDisputeRequest(BaseModel):
    order_id: str
    against_user_id: int
    issue_type: str
    claimant_summary: Optional[str] = None


class UploadEvidenceRequest(BaseModel):
    role: str          # "CLAIMANT" or "TARGET"
    file_type: str     # "IMAGE", "VIDEO", "DOCUMENT", "AUDIO"
    file_url: str


class SendMessageRequest(BaseModel):
    message: str


class AppealRequest(BaseModel):
    reason: str


class AdminResolveRequest(BaseModel):
    resolution: str           # FULL_REFUND | PARTIAL_REFUND | REJECTED
    admin_notes: str          # MANDATORY
    refund_amount: Optional[float] = None  # Required for PARTIAL_REFUND
    penalty_amount: Optional[float] = None # Optional for FULL_REFUND


class AdminEscalateRequest(BaseModel):
    reason: str


def _serialize_dispute_list(d: Dispute) -> dict:
    return {
        "id":              str(d.id),
        "order_id":        str(d.order_id) if d.order_id else None,
        "raised_by_id":    d.raised_by_id,
        "issue_type":      d.issue_type,
        "severity":        d.severity,
        "status":          d.status,
        "resolution":      d.resolution,
        "refund_amount":   float(d.refund_amount) if d.refund_amount else None,
        "locked_amount":   float(d.locked_amount) if d.locked_amount else None,
    }

def _serialize_dispute(d: Dispute) -> dict:
    return {
        "id":              str(d.id),
        "order_id":        str(d.order_id) if d.order_id else None,
        "raised_by_id":    d.raised_by_id,
        "against_user_id": d.against_user_id,
        "issue_type":      d.issue_type,
        "severity":        d.severity,
        "tier":            d.tier,
        "status":          d.status,
        "resolution":      d.resolution,
        "refund_amount":   float(d.refund_amount) if d.refund_amount else None,
        "locked_amount":   float(d.locked_amount) if d.locked_amount else None,
        "claimant_summary":d.claimant_summary,
        "admin_notes":     d.admin_notes,
        "sla_deadline":    d.sla_deadline.isoformat() if d.sla_deadline else None,
        "resolved_at":     d.resolved_at.isoformat() if d.resolved_at else None,
        "appealed_at":     d.appealed_at.isoformat() if d.appealed_at else None,
        "created_at":      d.created_at.isoformat() if d.created_at else None,
        "updated_at":      d.updated_at.isoformat() if d.updated_at else None,
        "product_name":    d.order.listing.title if getattr(d, 'order', None) and getattr(d.order, 'listing', None) else "N/A",
        "evidence":        [_serialize_evidence(e) for e in (d.evidence or [])],
        "messages":        [_serialize_message(m) for m in (d.messages or [])],
        "audit_logs":      [_serialize_audit(a) for a in (d.audit_logs or [])],
        "raised_by": {
            "id":       d.raised_by.id,
            "username": d.raised_by.username,
            "roles":    d.raised_by.roles if hasattr(d.raised_by, 'roles') else [],
            "full_name": d.raised_by.computed_full_name if hasattr(d.raised_by, 'computed_full_name') else "N/A",
        } if d.raised_by else None,
        "against_user": {
            "id":       d.against_user.id,
            "username": d.against_user.username,
            "roles":    d.against_user.roles if hasattr(d.against_user, 'roles') else [],
            "full_name": d.against_user.computed_full_name if hasattr(d.against_user, 'computed_full_name') else "N/A",
        } if d.against_user else None,
    }


def _serialize_evidence(e: DisputeEvidence) -> dict:
    return {
        "id":           str(e.id),
        "dispute_id":   str(e.dispute_id),
        "submitted_by": e.submitted_by,
        "role":         e.role,
        "file_url":     e.file_url,
        "file_type":    e.file_type,
        "created_at":   e.created_at.isoformat() if e.created_at else None,
    }


def _serialize_message(m: DisputeMessage) -> dict:
    return {
        "id":         str(m.id),
        "dispute_id": str(m.dispute_id),
        "sender_id":  m.sender_id,
        "message":    m.message,
        "is_admin":   m.is_admin,
        "is_system":  m.is_system,
        "created_at": m.created_at.isoformat() if m.created_at else None,
    }


def _serialize_audit(a: DisputeAuditLog) -> dict:
    return {
        "id":           str(a.id),
        "action":       a.action,
        "performed_by": a.performed_by,
        "old_value":    a.old_value,
        "new_value":    a.new_value,
        "created_at":   a.created_at.isoformat() if a.created_at else None,
    }


def _require_admin(current_user: User):
    if not current_user.roles or not any(r in ["admin", "superadmin"] for r in current_user.roles):
        raise HTTPException(status_code=403, detail="Admin access required.")


# ─────────────────────────────────────────────────────────────
# USER ENDPOINTS
# ─────────────────────────────────────────────────────────────

@router.post("/", summary="Raise a dispute")
def raise_dispute(
    body: RaiseDisputeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        clean_order_id = body.order_id.replace("order-", "") if body.order_id.startswith("order-") else body.order_id
        
        dispute = dispute_service.raise_dispute(
            db              = db,
            order_id        = clean_order_id,
            raised_by_id    = current_user.id,
            against_user_id = body.against_user_id,
            issue_type      = body.issue_type,
            claimant_summary= body.claimant_summary,
        )
        return {"message": "Dispute raised successfully.", "dispute": _serialize_dispute(dispute)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/my", summary="Get my disputes (as claimant or target)")
def get_my_disputes(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    disputes = dispute_service.get_my_disputes(db, current_user.id, skip=skip, limit=limit)
    return {"disputes": [_serialize_dispute_list(d) for d in disputes]}


@router.get("/{dispute_id}/", summary="Get dispute detail")
def get_dispute(
    dispute_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dispute = dispute_service.get_dispute(db, dispute_id)
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found.")
    # Only parties or admin can view
    is_admin = any(r in ["admin", "superadmin"] for r in (current_user.roles or []))
    if not is_admin and dispute.raised_by_id != current_user.id and dispute.against_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    return _serialize_dispute(dispute)


@router.post("/{dispute_id}/evidence/", summary="Attach evidence from presigned URL")
def upload_evidence(
    dispute_id: str,
    body: UploadEvidenceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        evidence = dispute_service.add_evidence(
            db            = db,
            dispute_id    = dispute_id,
            submitted_by_id = current_user.id,
            role          = body.role,
            file_url      = body.file_url,
            file_type     = body.file_type,
        )
        return {"message": "Evidence attached.", "evidence": _serialize_evidence(evidence)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Attachment failed: {str(e)}")


@router.post("/{dispute_id}/messages/", summary="Send a message in the dispute thread")
def send_message(
    dispute_id: str,
    body: SendMessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    is_admin = any(r in ["admin", "superadmin"] for r in (current_user.roles or []))
    try:
        msg = dispute_service.send_message(
            db         = db,
            dispute_id = dispute_id,
            sender_id  = current_user.id,
            message    = body.message,
            is_admin   = is_admin,
        )
        return {"message": "Message sent.", "chat_message": _serialize_message(msg)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{dispute_id}/appeal/", summary="File an appeal (losing party only)")
def file_appeal(
    dispute_id: str,
    body: AppealRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        dispute = dispute_service.file_appeal(
            db         = db,
            dispute_id = dispute_id,
            user_id    = current_user.id,
            reason     = body.reason,
        )
        return {"message": "Appeal filed. Case sent to Senior Admin.", "dispute": _serialize_dispute(dispute)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ─────────────────────────────────────────────────────────────
# ADMIN ENDPOINTS
# ─────────────────────────────────────────────────────────────

@router.get("/admin/stats/", summary="Admin: KPI stats")
def admin_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    return dispute_service.get_dispute_stats(db)


@router.get("/admin/all/", summary="Admin: List all disputes")
def admin_list_disputes(
    status: Optional[str] = None,
    severity: Optional[str] = None,
    tier: Optional[int] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    disputes = dispute_service.get_all_disputes_admin(db, status, severity, tier, skip, limit)
    return {"disputes": [_serialize_dispute(d) for d in disputes], "total": len(disputes)}


@router.get("/admin/{dispute_id}/", summary="Admin: Full case detail")
def admin_get_dispute(
    dispute_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    dispute = dispute_service.get_dispute(db, dispute_id)
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found.")
    return _serialize_dispute(dispute)


@router.patch("/admin/{dispute_id}/resolve/", summary="Admin: Execute judgment")
def admin_resolve(
    dispute_id: str,
    body: AdminResolveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    refund_amount = Decimal(str(body.refund_amount)) if body.refund_amount else None
    penalty_amount = Decimal(str(body.penalty_amount)) if body.penalty_amount else Decimal("0.00")
    try:
        dispute = dispute_service.admin_resolve(
            db            = db,
            dispute_id    = dispute_id,
            admin_id      = current_user.id,
            resolution    = body.resolution,
            admin_notes   = body.admin_notes,
            refund_amount = refund_amount,
            penalty_amount = penalty_amount,
        )
        return {"message": f"Dispute {body.resolution} executed.", "dispute": _serialize_dispute(dispute)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/admin/{dispute_id}/escalate/", summary="Admin: Escalate to Tier 2")
def admin_escalate(
    dispute_id: str,
    body: AdminEscalateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    try:
        dispute = dispute_service.escalate_dispute(
            db         = db,
            dispute_id = dispute_id,
            admin_id   = current_user.id,
            reason     = body.reason,
        )
        return {"message": "Escalated to Senior Admin.", "dispute": _serialize_dispute(dispute)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/admin/{dispute_id}/message/", summary="Admin: Send message to parties")
def admin_send_message(
    dispute_id: str,
    body: SendMessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    try:
        msg = dispute_service.send_message(
            db         = db,
            dispute_id = dispute_id,
            sender_id  = current_user.id,
            message    = body.message,
            is_admin   = True,
        )
        return {"message": "Message sent.", "chat_message": _serialize_message(msg)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
