from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status, Form, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from datetime import date, datetime, timezone
import os, shutil, uuid as uuid_module

from app.api.dependencies import get_db, get_current_verified_user
from app.models.user import User
from app.models.farmer import Farmer
from app.models.seller import Seller
from app.models.certification import (
    Certification,
    CertificationStatus,
    CERT_TYPES,
)
from app.schemas.certification import (
    CertificationCreate,
    CertificationResponse,
)

router = APIRouter()

CERT_UPLOAD_DIR = "uploads/certifications"
os.makedirs(CERT_UPLOAD_DIR, exist_ok=True)


def _check_and_expire(cert: Certification) -> Certification:
    """Auto-expire a certificate if its expiry date has passed."""
    if (
        cert.status == CertificationStatus.VALID
        and not cert.is_non_expirable
        and cert.expiry_date
        and cert.expiry_date < datetime.now(timezone.utc).date()
    ):
        cert.status = CertificationStatus.EXPIRED
    return cert




# ─── ADD CERTIFICATION ────────────────────────────────────────────────────────

@router.post("/", response_model=CertificationResponse, status_code=201)
def add_certification(
    cert_in: CertificationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_verified_user),
):
    """User (Farmer or Seller) adds a new certification. It starts with PENDING status."""
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    seller = db.query(Seller).filter(Seller.user_id == current_user.id).first()
    
    if not farmer and not seller:
        raise HTTPException(status_code=404, detail="Profile not found. Please complete Farmer or Seller registration first.")

    cert = Certification(
        farmer_id=farmer.farmer_id if farmer else None,
        seller_id=seller.seller_id if seller else None,
        cert_type=cert_in.cert_type,
        cert_name=cert_in.cert_name,
        cert_number=cert_in.cert_number,
        issuer=cert_in.issuer,
        applies_to_all_crops=cert_in.applies_to_all_crops,
        crop_names=cert_in.crop_names,
        issue_date=cert_in.issue_date,
        is_non_expirable=cert_in.is_non_expirable,
        expiry_date=None if cert_in.is_non_expirable else cert_in.expiry_date,
        file_url=cert_in.file_url,
        status=CertificationStatus.PENDING,
    )
    db.add(cert)
    db.commit()
    db.refresh(cert)
    return cert


# ─── LIST MY CERTIFICATIONS ───────────────────────────────────────────────────

@router.get("/", response_model=List[CertificationResponse])
def list_my_certifications(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_verified_user),
):
    """Get all certifications for the current user (Farmer or Seller)."""
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    seller = db.query(Seller).filter(Seller.user_id == current_user.id).first()
    
    if not farmer and not seller:
        raise HTTPException(status_code=404, detail="Profile not found")

    query = db.query(Certification)
    if farmer and seller:
        query = query.filter((Certification.farmer_id == farmer.farmer_id) | (Certification.seller_id == seller.seller_id))
    elif farmer:
        query = query.filter(Certification.farmer_id == farmer.farmer_id)
    else:
        query = query.filter(Certification.seller_id == seller.seller_id)

    certs = query.order_by(Certification.created_at.desc()).offset(skip).limit(limit).all()

    # Auto-expire stale certs and commit if changed
    changed = False
    for c in certs:
        old_status = c.status
        _check_and_expire(c)
        if c.status != old_status:
            changed = True

    if changed:
        db.commit()

    for c in certs:
        c.is_expired = (
            not c.is_non_expirable
            and c.expiry_date is not None
            and c.expiry_date < datetime.now(timezone.utc).date()
        )

    return certs


# ─── DELETE CERTIFICATION ─────────────────────────────────────────────────────

@router.delete("/{cert_id}", status_code=200)
def delete_certification(
    cert_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_verified_user),
):
    """Farmer deletes their own certification (only PENDING or REJECTED are deletable)."""
    farmer = db.query(Farmer).filter(Farmer.user_id == current_user.id).first()
    seller = db.query(Seller).filter(Seller.user_id == current_user.id).first()
    
    if not farmer and not seller:
        raise HTTPException(status_code=404, detail="Profile not found")

    cert_filter = [Certification.cert_id == cert_id]
    if farmer and seller:
        cert_filter.append((Certification.farmer_id == farmer.farmer_id) | (Certification.seller_id == seller.seller_id))
    elif farmer:
        cert_filter.append(Certification.farmer_id == farmer.farmer_id)
    else:
        cert_filter.append(Certification.seller_id == seller.seller_id)

    cert = db.query(Certification).filter(*cert_filter).first()

    if not cert:
        raise HTTPException(status_code=404, detail="Certification not found")

    if cert.status == CertificationStatus.VALID:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a valid (approved) certificate. Contact support.",
        )

    db.delete(cert)
    db.commit()
    return {"message": "Certification deleted"}


# ─── LIST AVAILABLE CERT TYPES ────────────────────────────────────────────────

@router.get("/types")
def get_cert_types():
    """Return all supported certificate types."""
    return {"types": CERT_TYPES}
