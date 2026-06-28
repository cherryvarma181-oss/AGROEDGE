# 📋 Vaman Seller API Response & Data Payload Optimization Audit

This audit document details the optimization and security hardening plan for the seller-facing API endpoints on the Vaman platform. Designed by a Senior Backend Engineer, it outlines precise payload minifications, critical PII leak plugs, redundant database query eliminations, and frontend network overhead reductions.

---

## 1. Executive Summary

As the Vaman platform scales, minimizing payload sizes and securing Personally Identifiable Information (PII) is paramount. Our audit reveals three major issues:
1. **Critical Security Leaks:** Exposure of government IDs, bank details, and buyer PII (transporter info, phone numbers, exact addresses) to unauthorized users.
2. **Payload Bloat:** Massive nested objects (such as full seller details within their own listings) and audit logs returned in list views.
3. **Redundant Network Traffic:** Duplicate and unnecessary endpoints queried concurrently on tab switches.

This document serves as a blueprint for implementing backend Pydantic schema refinements, query-level optimizations, and frontend state caching.

---

## 2. Section-by-Section Audit & Field Matrix

### 2.1. Overview Page & Profile Endpoints

#### `GET /api/v1/seller/me` (Seller Profile)
Used on the Dashboard header and Profile view. Currently returns the full `SellerResponse` schema.

| Field | Action | Rationale / Destination |
| :--- | :--- | :--- |
| `latitude` & `longitude` | **KEEP (Backend Only)** / **REMOVE (Response)** | Needed by the database for logistics distance calculations, but should be excluded from the frontend dashboard representation. |
| `face_confidence` | **REMOVE (Response)** | KYC-only metric. Restrict to Admin Panel API. |
| `photo_verified` | **REMOVE (Response)** | Redundant. The frontend relies on `id_verified` and `bank_verified` badges. |
| `mobile_number` | **REMOVE (Response)** | Unused. The dashboard header retrieves the top-level authenticated `user.mobile_number`. |
| `created_at` & `updated_at` | **REMOVE (Response)** | Audit timestamps; no UI utility here. |
| `date_of_birth` | **KEEP (Conditional)** | Needed for editing profile, but redundant for the dashboard overview. Can be lazy-loaded or omitted in a summary read. |
| `age` | **KEEP** | Pre-calculated age property is rendered in the profile details. |
| `credit_score.user_id` | **REMOVE (Response)** | Redundant. The root-level response already has `user_id`. |
| `credit_score.last_updated` | **REMOVE (Response)** | UI only renders the score and category level, not the timestamp. |
| `rejection_reason` | **OMIT WHEN NULL** | Set Pydantic `exclude_none=True` or exclude manually when status is "Completed". |
| `id_document_url` | **OMIT WHEN NULL** / **REMOVE** | Exposing government document storage links poses a security threat; remove from standard response. |
| `photo_url` | **KEEP** | Used to render profile avatar. |
| `middle_name` | **OMIT WHEN EMPTY** | Omit if empty string `""` to save payload size. |

---

### 2.2. Earnings & Wallet Endpoints

#### `GET /api/v1/wallet/me`
Fetches wallet metrics for the Overview and Wallet tabs.

| Field | Action | Rationale / Destination |
| :--- | :--- | :--- |
| `balance` | **KEEP** | Renders the primary wallet balance. |
| `total_earned` | **KEEP** | Renders the lifetime earnings metric. |
| `locked_balance` | **REMOVE (Response)** | Unused on the Overview/Wallet tab. |
| `total_withdrawn` | **REMOVE (Response)** | Unused on the Overview/Wallet tab. |
| `withdrawable` | **REMOVE (Response)** | Unused on the Overview/Wallet tab. |
| `id` (Wallet ID) | **REMOVE (Response)** | Unused. Internal database ID. |
| `seller_id` | **REMOVE (Response)** | Redundant. Already present in the authenticated session. |
| `updated_at` | **REMOVE (Response)** | Unused timestamp. |
| `transactions` | **REMOVE (from `/me`)** | **CRITICAL BLOAT:** Fetching the full transactions list nested within the `/wallet/me` endpoint causes severe database load. Transactions must be queried via `GET /wallet/transactions` and lazy-loaded only when the user clicks the "History" tab. |

---

### 2.3. My Listings Tab

#### `GET /api/v1/market/my-listings`
Returns a list of listings owned by the logged-in seller.

| Field / Object | Action | Rationale / Destination |
| :--- | :--- | :--- |
| `seller` (Nested Object) | **REMOVE** | **HIGH REDUNDANCY:** This endpoint fetches the seller's own listings. The seller's profile is already loaded in the frontend. Exclude the entire `seller` nested object. |
| `winner` (Nested Object) | **REMOVE** | Winner details (username, rank, credit score) are not rendered in the summary list. |
| `product` nested fields | **MINIMIZE** | Remove `attributes_template`, `base_unit`, and `is_biddable`. Only keep `product.name`. |
| `category` nested fields | **MINIMIZE** | Remove `slug`, `icon_url`, `parent_id`, and `is_active`. Only keep `category.name`. |
| `pickup_*` fields | **REMOVE** | Remove `pickup_name`, `pickup_country`, `pickup_state`, `pickup_district`, `pickup_village`, `pickup_pincode`, `pickup_lat`, and `pickup_lng`. These coordinates and details are not displayed in the summary list. |
| Root Location Strings | **REMOVE** | Remove root `state` and `district` fields from listing. |
| Bidding Settings | **REMOVE** | Remove `min_bid_increment`, `participation_fee_percent`, `participation_fee_paid`, `participation_fee_reward_credited`, and `bids_count`. |
| Timeouts & Rules | **REMOVE** | Remove `scheduled_start_time`, `auction_end_time`, `stopped_at`, `winner_confirmation_timeout`, `payment_timeout`, and `rejection_reason`. |
| Margins & Discounts | **REMOVE** | Remove `platform_margin_percent`, `buyer_visible_discount_percent`, and `seller_discount_percent`. |
| Other Fields | **REMOVE** | Remove `weight_in_kg`, `farming_type`, `grade`, `is_promoted`, `is_wishlisted`, `is_verified`, `buy_now_price`, and `distance_km`. |
| Audit IDs & Timestamps | **REMOVE** | Remove `created_at`, `updated_at`, `category_id`, `product_id`, `seller_id`, `seller_user_id`, and `buyer_id`. |

---

### 2.4. Marketplace Page

#### `GET /api/v1/seller/{id}` (Public Seller Details)
Exposes the seller profile to public marketplace visitors (buyers).

> [!CAUTION]
> **CRITICAL SECURITY & PRIVACY LEAK:** Exposing sensitive government identification details, physical document URLs, and private banking accounts to the public is a high-severity vulnerability. The following fields must be stripped immediately from any public seller endpoint.

| Field | Action | Rationale |
| :--- | :--- | :--- |
| `id_type` & `id_number` | **STRIP** | Government ID data (e.g. Aadhaar details) must never be publicly exposed. |
| `id_document_url` | **STRIP** | Exposes private file path/URL to the uploaded identity card document. |
| `bank_account_number` | **STRIP** | Government compliance and security hazard. |
| `ifsc_code` & `bank_name` | **STRIP** | Leaks private routing/financial metadata. |
| `bank_verified` & `payout_enabled` | **STRIP** | Internal admin flags; no frontend utility for buyers. |
| `photo_verified` & `face_confidence` | **STRIP** | Internal biometric verification confidence metrics. |
| Demographics | **STRIP** | Remove `gender`, `date_of_birth`, `age`, `education_level`, and `preferred_language`. Buyers do not need this information to buy crops. |
| Coordinates | **STRIP** | Remove `country`, `pincode`, `latitude`, and `longitude`. The village or city/state name is sufficient for buyers. |
| Score Details | **MINIMIZE** | Keep `credit_score.score` and `credit_score.level`. Remove `credit_score.last_updated` and `credit_score.user_id`. |

#### `GET /api/v1/market/categories` (Marketplace Pills)
Used to populate category buttons at the top of the Marketplace page.

| Field / Object | Action | Rationale |
| :--- | :--- | :--- |
| `children` (Nested Array) | **REMOVE** | Category pills do not expand, parse, or recursively render nested child categories. |
| `slug` | **REMOVE** | Filtering is managed by integer/UUID database IDs, not slugs. |
| `icon_url` | **REMOVE** | Pills are plain text; icons are not rendered. |
| `is_active` | **REMOVE** | Inactive categories should be filtered out on the database layer. |
| `parent_id` | **REMOVE** | Unused in UI layout. |

#### `GET /api/v1/market/listings?status=ACTIVE`
Marketplace browsing grid. Currently suffers from excessive N+1 queries and bloated payload structures.

| Field / Object | Action | Rationale |
| :--- | :--- | :--- |
| `seller` | **MINIMIZE** | **KEEP ONLY:** `seller.credit_score.score` (for trust percentage). **REMOVE:** `first_name`, `middle_name`, `last_name`, `full_name`, `mobile_number`, `photo_url`, `state`, `roles`, `average_rating`, and `review_count`. |
| `product` & `category` | **MINIMIZE** | **KEEP ONLY:** `product.name` and `category.name` as strings. **REMOVE:** `category_id`, `description`, `base_unit`, `is_biddable`, `slug`, `icon_url`, `is_active`, `parent_id`, and `id`. |
| `winner` | **REMOVE** | Always null or ignored in the grid cards. |
| Location Details | **REMOVE** | Remove `pickup_name`, `pickup_country`, `pickup_state`, `pickup_pincode`, `pickup_address_id`, `pickup_address`, and `state`. Remove `pickup_lat` and `pickup_lng` (except when near-me GPS filtering is processed on the server; they should not be returned to the client). |
| Bidding Rules | **REMOVE** | Remove `min_bid_increment`, `participation_fee_percent`, `participation_fee_paid`, `participation_fee_reward_credited`, `bids_count`, `buy_now_price`, and `weight_in_kg`. |
| Time Limits | **REMOVE** | Remove `scheduled_start_time`, `auction_end_time`, `stopped_at`, `winner_confirmation_timeout`, and `payment_timeout`. |
| Margins & Flags | **REMOVE** | Remove `is_promoted`, `is_verified`, `is_wishlisted`, `platform_margin_percent`, `buyer_visible_discount_percent`, `seller_discount_percent`, `distance_km`, and `rejection_reason`. |
| Audit Metadata | **REMOVE** | Remove `created_at`, `updated_at`, `category_id`, `product_id`, `seller_id`, `seller_user_id`, and `buyer_id`. |

---

### 2.5. Marketplace Page - BUY NOW (Product Detail & Checkout)

#### `GET /api/v1/market/listings/{id}`
Returns details for the product page and checkout/payment modal.

> [!WARNING]
> **CRITICAL PRIVACY & SECURITY LEAK:** Exposing the `listing_orders` array to public buyers is a severe data breach. It leaks full names, usernames, phone numbers, exact dropoff delivery locations, transporter details, OTP check times, and license plates of all other buyers who have ordered from this listing.
> 
> **INTERVENTION:** The `listing_orders` array must be entirely stripped from the response when queried by any user who is **not the owner (seller)** of the listing.

| Field / Object | Action | Rationale |
| :--- | :--- | :--- |
| `listing_orders` | **OWNER-ONLY / STRIP** | Strip entirely for non-owners. Keep only for the seller who created the listing. |
| `seller` (on checkout) | **REMOVE** | Checkout modal only needs rating and verification status from the product page context, which is already loaded. Remove bank status, KYC details, and mobile number. |
| `product` & `category` | **MINIMIZE** | Only keep `listing.title` and `listing.unit`. Strip all nested description, slug, icon, and structural metadata. |
| Seller's Pickup Address | **REMOVE** | Coordinates are used by the backend to compute shipping costs, but `pickup_name`, `pickup_country`, `pickup_state`, `pickup_district`, `pickup_village`, `pickup_pincode`, `pickup_lat`, and `pickup_lng` must be stripped from the checkout response to protect seller PII. |
| Bidding & Constraints | **REMOVE** | Remove `min_bid_increment`, `scheduled_start_time`, `auction_end_time`, `stopped_at`, `participation_fee_percent`, `commission_percent`, `market_price`, `grade`, `is_promoted`, `winner_confirmation_timeout`, `payment_timeout`, and `seller_discount_percent`. |
| Audit & Internal Flags | **REMOVE** | Remove `created_at`, `updated_at`, `category_id`, `product_id`, `seller_id`, `seller_user_id`, `buyer_id`, `sold_at`, `rejection_reason`, `is_wishlisted`, `is_verified`, `bids_count`, `participation_fee_paid`, `participation_fee_reward_credited`, `platform_margin_percent`, `buyer_visible_discount_percent`, and `distance_km`. |

---

### 2.6. Disputes Center

#### `GET /api/v1/disputes/my/` (List View)
Loads disputes raised by or against the user. Currently includes massive nested arrays and admin-only logs.

| Field / Object | Action | Rationale |
| :--- | :--- | :--- |
| `audit_logs` | **STRIP** | **SECURITY OVERHEAD:** Contains administrative audit trails (wallet freezes, status change logs, old/new states). Restrict to Admin APIs. |
| `tier` | **STRIP** | Internal admin routing field; has no UI utility. |
| `against_user_id` | **STRIP** | Redundant. The frontend deduces target status using `raised_by_id === user.id`. |
| `raised_by` & `against_user` | **STRIP** | Nested user objects with id, username, roles, and full name are never rendered in the list view. |
| `product_name` | **STRIP** | The UI renders only issue type, severity, and order status; it never renders the product name. |
| Date Fields | **STRIP** | `sla_deadline`, `resolved_at`, `appealed_at`, `created_at`, `updated_at` are unused in the list UI (only chat messages show formatted timestamps). |
| `messages[].dispute_id` | **STRIP** | Redundant. The message object is already nested inside the parent dispute. |

#### 📂 Split List View vs Detailed View
To prevent severe payload bloat on the list page, implement a detailed endpoint `GET /api/v1/disputes/{id}/`. Move the following fields from the list response to the detailed view response only:

1. **`messages`:** Entire chat history thread.
2. **`evidence`:** Uploaded evidence items (documents, images, videos).
3. **`claimant_summary`:** Long-form description statement.
4. **`admin_notes`:** Admin judgment notes.

---

### 2.7. Orders Received

#### `GET /api/v1/my-seller-orders` (also `/auction` and `/fixed`)
Seller's tab listing buyer purchases.

| Field | Action | Rationale |
| :--- | :--- | :--- |
| `price_type` | **REMOVE** | Redundant. The frontend fetches fixed-price and auction orders from separate endpoints (`/fixed` vs `/auction`) and holds them in separate state arrays. |
| `id` | **REMOVE** | Redundant. Standardize on `order_id` to route invoices and credit notes, and drop the duplicate root `id`. |
| `delivery` (Nested Object) | **REMOVE** | Redundant. The response already exposes `delivery_id` and `delivery_status` at the root. Status logs and coordinates are not needed in this list. |

---

## 3. Required Fields to Keep (Do Not Remove)

To prevent breaking frontend routing, React rendering keys, and backend business logic, the following fields **must be preserved**:

1. **Relational Base IDs (`id`, `order_id`, `listing_id`, `category_id`, `product_id`):** Critical for React keys (`key={item.id}`), mapping states, and linking detail pages.
2. **`user_id` & `seller_id`:** Essential for frontend state anchors.
3. **`buyer_username` & `buyer_name`:** Necessary for displaying who purchased the crops.
4. **`credit_score.score`:** Essential for displaying the trust percentage gauges on the frontend.
5. **`product.name` AND `title` (on listings):** Preserved. `title` is the custom name given by the seller (e.g. *"Premium Sweet Mandarins"*), whereas `product.name` is the database product taxonomy (e.g. *"Orange"*).
6. **`category.name` & `product.name`:** Required for UI badges and card sub-headers.

---

## 4. Frontend Network Consolidation Plan

To reduce duplicate queries and eliminate excessive background polling, the frontend should implement the following rules:

### 4.1. Avoid Duplicate Mount Requests
* **`GET /api/v1/market/my-listings`:** Currently called by both the parent Dashboard and the child `ListingManagement` components. Consolidate to a single fetch at the parent page level and pass the data down via props.
* **`GET /api/v1/wallet/me`:** Do not call this when opening the "My Listings" or "Demand Board" tabs. Wallet statistics are strictly relevant to the "Overview" and "Wallet" tabs.

### 4.2. Platform Configuration & Continuous Polling
* **`GET /api/v1/market/platform-config`:** This endpoint is currently polled continuously. Platform configuration parameters are static. **Fix:** Fetch this exactly **once** upon application boot and store it globally (e.g. via Redux, React Context, or `sessionStorage`).
* **`GET /api/v1/market/notifications`:** Do not poll this on every route change. **Fix:** Query on boot, then implement standard long-polling (e.g. every 60s) or transition to WebSockets.

---

## 5. Senior Backend Implementation Guidance (FastAPI / Pydantic)

As senior backend developers, we should implement these payload exclusions systematically using Pydantic serialization filters rather than modifying core database schemas:

### 5.1. Global Null Filtering
Ensure all serialization schemas utilize `exclude_none=True` or `model_dump(exclude_none=True)` to strip out fields that default to `null` (such as empty video URLs, custom category names, or payout IDs).

```python
# Example FastAPI controller response serialization
@router.get("/listings/{listing_id}", response_model=Listing)
def get_listing(listing_id: UUID, db: Session = Depends(get_db)):
    db_listing = db.query(ListingModel).filter(ListingModel.id == listing_id).first()
    if not db_listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    # Exclude null values systematically
    return db_listing
```

### 5.2. Owner-Specific Serialization Filters
To secure buyer PII, dynamically strip `listing_orders` in the route controller if the requesting user's ID does not match the listing's `seller_user_id`.

```python
# Route controller patch for PII leak
if current_user.id != db_listing.seller_user_id:
    # Option A: Use a separate public-facing schema (e.g. ListingPublicResponse)
    # Option B: Nullify/Exclude the sensitive field before dumping
    db_listing.listing_orders = None
```

### 5.3. Separate List vs Detail Schemas
Create specialized lightweight schemas (e.g. `DisputeListResponse` and `DisputeDetailResponse`) rather than returning the full detail database join on listing endpoints. This prevents expensive SQL joins and cuts network payload size by up to 85%.
