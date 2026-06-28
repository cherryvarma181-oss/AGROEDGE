# 🚀 Farmer API Response Optimization Action Plan (Developer-Friendly)

This document outlines the detailed optimization plan for the Farmer APIs on the Vaman crop management platform. It matches the 9-page PDF audit instructions, categorizing fields to remove, fields to keep, and frontend optimization strategies.

---

## 1. User Profile

| Field / Object | Action | Developer / Senior Backend Rationale |
| :--- | :--- | :--- |
| `user_id` | **REMOVE** | **PII / Data Exposure:** The profile data is already scoped to the authenticated user. Sending this internal mapping ID is unnecessary. |
| `crop_experiences` | **REMOVE / CONSOLIDATE** | **Redundancy:** Overlaps with `crops_familiar_with`. Consolidate into `crops_familiar_with` and drop `crop_experiences`. |
| `crop_experiences.id` | **REMOVE** | **Internal Database ID:** Not utilized by the frontend. |
| `crop_experiences.farmer_id` | **REMOVE** | **Internal DB ForeignKey:** Redundant since the parent profile scope is already the authenticated farmer. |

---

## 2. Wallet & Transactions

| Field | Action | Developer / Senior Backend Rationale |
| :--- | :--- | :--- |
| **Consolidated Response** | **REFACTOR** | **Duplicate Payloads:** Both `Wallet Me` and `Wallet Transactions` return redundant transaction lists. Transactions should be stripped from `/wallet/me` and fetched separately via `/wallet/transactions`. |
| `buyer_wallet_id` | **REMOVE** | **Null Value:** Farmer-specific context. Always returned as `null`. |
| `seller_wallet_id` | **REMOVE** | **Null Value:** Farmer-specific context. Always returned as `null`. |
| `payout_id` | **REMOVE** | **Null Value:** Never populated or consumed by the farmer dashboard. |
| `farmer_wallet_id` | **REMOVE** | **Redundant Context:** The wallet ID is already known at the root context level. Exclude it from the individual transaction lines. |
| `id` (Transaction ID) | **KEEP** | **CRITICAL FOR FRONTEND:** React requires a unique `id` for rendering list elements (`key={item.id}`) to prevent UI bugs. |
| `order_id` | **KEEP** | **CRITICAL FOR FRONTEND:** Required for user interaction (clicking a transaction to view the invoice/order details). |

---

## 3. Notifications

| Field / Action | Target | Developer / Senior Backend Rationale |
| :--- | :--- | :--- |
| **Fetch frequency** | **REDUCE CALLS** | **Frontend Polling Overhead:** Don't call `/notifications` on every sidebar navigation click. Fetch once at boot and update via WebSockets or a slow background poll (e.g. 60s). |
| `recipient_id` | **REMOVE** | **Redundant Context:** Scoped to the authenticated user. The frontend already holds the active user profile. |

---

## 4. My Listings

| Field / Object | Action | Developer / Senior Backend Rationale |
| :--- | :--- | :--- |
| `category` (Root) | **REMOVE** | **Redundant Nesting:** Listing category details are already nested under `product.category`. Remove the duplicate root-level `category` object. |
| `commission_percent` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |
| `winner_confirmation_timeout` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |
| `payment_timeout` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |
| `buy_now_price` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |
| `pickup_address` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |
| `distance_km` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |
| `video_url` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |
| `description` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |
| `rejection_reason` | **OMIT WHEN NULL** | Set `exclude_none=True` in serialization schemas. |

---

## 5. Listing Creation & Category Dropdowns

| Field | Action | Developer / Senior Backend Rationale |
| :--- | :--- | :--- |
| `icon_url` | **REMOVE** | **Null Value:** Consistently `null`. Exclude from response until icons are actually integrated. |
| `is_active` | **REMOVE** | **Static Boolean:** The backend should filter out inactive categories automatically. Returning `is_active: true` for every category is wasted bytes. |
| `slug` | **REMOVE (dropdown only)** | **Redundant String:** Dropdowns only require `id` and `name` for selection. Exclude `slug` from creation/form schemas to keep payload light. |

---

## 6. Orders Received (Auction & Fixed)

| Field / Object | Action | Developer / Senior Backend Rationale |
| :--- | :--- | :--- |
| `custom_product_name` | **OMIT WHEN NULL** | Exclude field when `null`. |
| `custom_category_name` | **OMIT WHEN NULL** | Exclude field when `null`. |
| `buyer_credit_score` | **REMOVE (from list)** | **Heavy Object Join:** Dispute/Credit score components do not need to load in the list view. Exclude `buyer_credit_score` from `/my-seller-orders` list views and lazy-load on details pages. |
| `product.name` vs `title` | **KEEP BOTH** | **CRITICAL TAXONOMY:** `title` is the custom user listing title (e.g. *"rockstocks"*), whereas `product.name` is the standardized botanical system name (e.g. *"Rootstocks"*). Keep both for proper taxonomic grouping and search indexing. |

---

## 7. Orders Received: My Shipments

| Field / Object | Action | Developer / Senior Backend Rationale |
| :--- | :--- | :--- |
| `candidate_transporters` | **REMOVE (from list)** | **List Bloat:** Internal transporter assignment bidding array. Large and unused in summary card views. |
| `status_logs` | **REMOVE (from list)** | **List Bloat:** Timeline history logs are only rendered on the shipment tracking detail view. |
| `transporter_id` | **REMOVE** | **Redundancy:** Duplicate of `transporter.id`. Keep only the nested `transporter.id`. |

---

## 8. Platform Settings & Global Config

* **Continuous Polling:** The `/market/platform-config` endpoint is static and shouldn't poll repeatedly on navigation.
* **Fix:** Fetch this config **exactly once** during application boot and cache it inside frontend global state (Context API/Redux) or browser `sessionStorage`.

---

## 💻 Pydantic Code Guidance for Developers

To achieve these changes systematically, use Pydantic's serialization configuration.

### Global Null Exclusion (FastAPI example):
```python
from pydantic import BaseModel, ConfigDict

class ListingResponse(BaseModel):
    # Enable global serialization parameters
    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True
    )
```

And update route handlers to dump payloads with `exclude_none=True`:
```python
@router.get("/my-listings")
def get_my_listings(db: Session = Depends(get_db)):
    listings = db.query(ListingModel).all()
    # Serialize while removing all null values dynamically
    return [ListingSchema.model_validate(l).model_dump(exclude_none=True) for l in listings]
```
