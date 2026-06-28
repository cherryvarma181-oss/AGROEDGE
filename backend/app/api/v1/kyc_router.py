"""
Bank KYC API endpoints.
Uses the free Razorpay IFSC API (backed by RBI data) to:
  1. Validate and look up any IFSC code → returns bank, branch, address, city, state
  2. Validate account number format
  3. (Extensible) Penny drop for full owner-name verification (requires paid integration)
"""
import httpx
from fastapi import APIRouter, HTTPException, status, Query
from pydantic import BaseModel
import re

router = APIRouter()

IFSC_API = "https://ifsc.razorpay.com"

# ─── Schemas ────────────────────────────────────────────────────────────────────

class IFSCLookupResponse(BaseModel):
    ifsc: str
    bank: str
    branch: str
    address: str
    city: str | None
    district: str | None
    state: str | None
    contact: str | None
    rtgs: bool | None
    neft: bool | None
    imps: bool | None
    upi: bool | None
    micr: str | None


class BankVerifyRequest(BaseModel):
    ifsc_code: str
    account_number: str


class BankVerifyResponse(BaseModel):
    ifsc_valid: bool
    account_format_valid: bool
    bank_name: str | None
    branch: str | None
    city: str | None
    state: str | None
    message: str


# ─── Helper ──────────────────────────────────────────────────────────────────────

def validate_ifsc_format(ifsc: str) -> bool:
    """IFSC format: 4 uppercase letters + '0' + 6 alphanumeric chars (total 11)"""
    return bool(re.match(r'^[A-Z]{4}0[A-Z0-9]{6}$', ifsc.strip().upper()))


def validate_account_number(account: str) -> bool:
    """Most Indian bank account numbers are 9–18 digits."""
    cleaned = re.sub(r'\s', '', account.strip())
    return bool(re.match(r'^\d{9,18}$', cleaned))


# ─── Routes ──────────────────────────────────────────────────────────────────────

@router.get("/ifsc/{ifsc_code}", response_model=IFSCLookupResponse)
async def lookup_ifsc(ifsc_code: str):
    """
    Look up an IFSC code using the Razorpay public IFSC API.
    Returns full bank branch details.
    
    Example: GET /api/v1/kyc/ifsc/SBIN0001234
    """
    clean = ifsc_code.strip().upper()

    if not validate_ifsc_format(clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid IFSC format '{clean}'. Expected format: AAAA0NNNNNN (11 characters)"
        )

    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.get(f"{IFSC_API}/{clean}")
        except httpx.RequestError as e:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Bank lookup service is temporarily unavailable. Please try again."
            )

    if resp.status_code == 404:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"IFSC code '{clean}' not found in RBI database. Please double-check your code."
        )
    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Bank data provider returned an unexpected response."
        )

    data = resp.json()
    return IFSCLookupResponse(
        ifsc=data.get("IFSC", clean),
        bank=data.get("BANK", "Unknown Bank"),
        branch=data.get("BRANCH", ""),
        address=data.get("ADDRESS", ""),
        city=data.get("CITY"),
        district=data.get("DISTRICT"),
        state=data.get("STATE"),
        contact=data.get("CONTACT"),
        rtgs=data.get("RTGS"),
        neft=data.get("NEFT"),
        imps=data.get("IMPS"),
        upi=data.get("UPI"),
        micr=data.get("MICR"),
    )


@router.post("/verify-bank", response_model=BankVerifyResponse)
async def verify_bank_details(payload: BankVerifyRequest):
    """
    Verify bank details:
    1. Validates IFSC format and looks up real bank data from RBI API
    2. Validates account number format (digit count)
    3. Returns combined verification status

    For full Penny Drop (actual account ownership verification),
    integrate a paid provider like Razorpay Fund Accounts or Cashfree.
    """
    clean_ifsc = payload.ifsc_code.strip().upper()
    clean_account = payload.account_number.strip()

    ifsc_format_ok = validate_ifsc_format(clean_ifsc)
    account_format_ok = validate_account_number(clean_account)

    if not ifsc_format_ok:
        return BankVerifyResponse(
            ifsc_valid=False,
            account_format_valid=account_format_ok,
            bank_name=None,
            branch=None,
            city=None,
            state=None,
            message=f"Invalid IFSC format. Expected AAAA0NNNNNN (11 chars), got '{clean_ifsc}'"
        )

    # Try actual IFSC API lookup
    bank_data = None
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.get(f"{IFSC_API}/{clean_ifsc}")
            if resp.status_code == 200:
                bank_data = resp.json()
        except Exception:
            pass  # Will still return format validation results

    if bank_data:
        return BankVerifyResponse(
            ifsc_valid=True,
            account_format_valid=account_format_ok,
            bank_name=bank_data.get("BANK"),
            branch=bank_data.get("BRANCH"),
            city=bank_data.get("CITY"),
            state=bank_data.get("STATE"),
            message=(
                "Bank IFSC verified successfully. Account number format is valid."
                if account_format_ok
                else "Bank IFSC verified but account number format is invalid (must be 9–18 digits)."
            )
        )
    else:
        return BankVerifyResponse(
            ifsc_valid=False,
            account_format_valid=account_format_ok,
            bank_name=None,
            branch=None,
            city=None,
            state=None,
            message="IFSC code not found in RBI database. Please check your IFSC code."
        )
