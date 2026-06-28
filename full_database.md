# VAMAN Crop Management - Exhaustive Database Structure

This document provides the complete, field-by-field specification for every table in the VAMAN ecosystem, extracted directly from the production SQLAlchemy models.

---

## 1. Identity & Access Management

### `users`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | SERIAL | Primary Key |
| username | VARCHAR(255) | Unique |
| first_name | VARCHAR(100) | Not Null |
| middle_name | VARCHAR(100) | |
| last_name | VARCHAR(100) | Not Null |
| gender | VARCHAR(20) | Not Null |
| mobile_number | VARCHAR(20) | Unique, Not Null |
| email | VARCHAR(255) | Unique |
| hashed_password | TEXT | |
| preferred_language | VARCHAR(50) | Not Null |
| date_of_birth | TIMESTAMP | |
| address | JSONB | Default: '{}' (country, state, district, village, pincode) |
| photo_url | TEXT | |
| photo_verified | BOOLEAN | Default: FALSE |
| id_type | VARCHAR(50) | |
| id_number | TEXT | |
| id_document_url | TEXT | |
| id_verified | BOOLEAN | Default: FALSE |
| kyc_tier | VARCHAR(50) | Default: 'Tier 1' |
| rejection_reason | TEXT | |
| face_confidence | VARCHAR(50) | |
| bank_accounts | JSONB | Default: '{}' (farmer/buyer keys with holder, account, ifsc, bank) |
| is_active | BOOLEAN | Default: TRUE |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

### `otps`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | Integer | Primary Key, Index |
| mobile_number | String | Nullable |
| email | String | Nullable |
| otp_code | String | Not Null |
| is_used | Boolean | Default: False |
| created_at | DateTime | Server Default: now() |
| expires_at | DateTime | Not Null |

---

## 2. User Profiles & Verification

### `farmers`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| farmer_id | UUID | Primary Key |
| user_id | INTEGER | Foreign Key (users.id) |
| education_level | VARCHAR(100) | Not Null |
| farming_experience_years | INTEGER | Not Null |
| location | JSONB | Default: '{}' (latitude, longitude) |
| profile_status | profile_status_enum | Default: 'Pending' ('Approved', 'Pending', 'Not Applied') |
| total_landholding | DECIMAL(10,2) | Not Null |
| soil_test_history | BOOLEAN | Not Null |
| irrigation_type | VARCHAR(100) | Not Null |
| farming_type | VARCHAR(100) | |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

### `sellers`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| seller_id | UUID | Primary Key |
| user_id | INTEGER | Foreign Key (users.id) |
| education_level | VARCHAR(100) | Not Null |
| location | JSONB | Default: '{}' (latitude, longitude) |
| profile_status | profile_status_enum | Default: 'Pending' |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

### `buyers`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| buyer_id | UUID | Primary Key |
| user_id | INTEGER | Foreign Key (users.id) |
| buyer_type | VARCHAR(100) | |
| profile_status | profile_status_enum | Default: 'Pending' |
| current_day_reward | DECIMAL(12,2) | Default: 0.00 |
| last_reward_date | TIMESTAMP | |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

### `transporter_profiles`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | SERIAL | Primary Key |
| user_id | INTEGER | Foreign Key (users.id), Unique |
| business_name | VARCHAR(255) | Not Null |
| business_type | VARCHAR(50) | Not Null |
| vehicle_type | VARCHAR(50) | Not Null |
| vehicle_number | VARCHAR(50) | Not Null |
| capacity_kg | FLOAT | Not Null |
| service_radius_km | INTEGER | Default: 50 |
| service_area | VARCHAR(255) | |
| profile_status | profile_status_enum | Default: 'Pending' |
| is_available | BOOLEAN | Default: TRUE |
| location | JSONB | Default: '{}' (latitude, longitude) |
| documents | JSONB | Default: '{}' (license, rc, insurance, etc.) |
| ratings | JSONB | Default: '{rating: 5.0, ...}' |
| total_completed_trips | INTEGER | Default: 0 |
| is_veteran | BOOLEAN | Default: FALSE |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

---

## 3. Marketplace & Trading

### `categories`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| name | String | Not Null |
| slug | String | Unique, Index, Not Null |
| icon_url | String | Nullable |
| is_active | Boolean | Default: True |
| parent_id | UUID | Foreign Key (categories.id), Nullable |

### `products`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| category_id | UUID | Foreign Key (categories.id), Not Null |
| name | String | Not Null |
| description | Text | Nullable |
| base_unit | String | Not Null (kg, quintal, etc.) |
| is_biddable | Boolean | Default: True |
| attributes_template | JSON | Nullable |

### `listings` (Ultra-Lean Discovery Index)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| seller_id | INTEGER | Foreign Key (users.id), Not Null |
| category_id | UUID | Foreign Key (categories.id), Nullable |
| product_id | UUID | Foreign Key (products.id), Nullable |
| title | VARCHAR(255) | Not Null |
| status | VARCHAR(50) | Default: 'PENDING' |
| transaction_mode | VARCHAR(50) | Default: 'SELL' |
| price_type | VARCHAR(50) | Default: 'FIXED' |
| base_price | DECIMAL(12,2) | Not Null |
| quantity | DECIMAL(12,2) | Not Null |
| unit | VARCHAR(20) | Not Null |
| state | VARCHAR(100) | Indexed (Direct regional filter) |
| district | VARCHAR(100) | Indexed (Direct regional filter) |
| thumbnail_url | TEXT | Primary preview image |
| is_promoted | BOOLEAN | Default: FALSE |
| is_exportable | BOOLEAN | Default: FALSE |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

### `listing_stats` (High-Frequency Concurrency Table)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| listing_id | UUID | Primary Key, Foreign Key (listings.id) |
| current_highest_bid | DECIMAL(12,2) | Default: 0.00 |
| total_bids | INTEGER | Default: 0 |
| view_count | INTEGER | Default: 0 |
| updated_at | TIMESTAMP | Default: NOW() |

### `listing_details` (Lazy Loaded Heavy Data)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| listing_id | UUID | Primary Key, Foreign Key (listings.id) |
| description | TEXT | Detailed item description |
| media | JSONB | {images: [], video_url: string} |
| pickup_full_address | JSONB | {name, village, pincode, address, lat, lng} |
| trade_configs | JSONB | {fees: {}, discounts: {}, margins: {}, timeouts: {}} |
| attributes | JSONB | {grade, farming_type, weight_in_kg, custom_names: {}} |
| auction_logic | JSONB | {min_bid_increment, buy_now_price} (Null if price_type is FIXED) |
| timeline | JSONB | {scheduled_start, auction_end, stopped_at, sold_at} |
| rejection_reason | TEXT | Nullable |
| updated_at | TIMESTAMP | Default: NOW() |

### `bids`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| listing_id | UUID | Foreign Key (listings.id), Not Null |
| bidder_id | Integer | Foreign Key (users.id), Not Null |
| amount | DECIMAL(12, 2) | Not Null |
| status | VARCHAR(20) | Default: 'ACTIVE' (OUTBID, CANCELLED, WINNING) |
| idempotency_key | VARCHAR(100) | Unique (Prevents duplicate bids) |
| audit_trail | JSONB | {ip, device_id, user_agent} |
| created_at | TIMESTAMP | Default: NOW() |

### `auction_winners`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| listing_id | UUID | Foreign Key (listings.id), Not Null |
| buyer_id | Integer | Foreign Key (users.id), Not Null |
| bid_id | UUID | Foreign Key (bids.id), Not Null |
| order_id | UUID | Foreign Key (orders.id), Nullable |
| rank | Integer | Default: 1 (Multi-winner support) |
| status | VARCHAR(50) | Default: 'PENDING' (CONFIRMED, EXPIRED, REJECTED) |
| confirmation_deadline | TIMESTAMP | Not Null |
| confirmed_at | TIMESTAMP | |
| system_meta | JSONB | {rejection_reason, timeout_logs} |
| created_at | TIMESTAMP | Default: NOW() |
---

## 4. Orders & Logistics

### `orders` (Lean Discovery Layer)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| listing_id | UUID | Foreign Key (listings.id), Not Null |
| buyer_id | Integer | Foreign Key (users.id), Not Null |
| seller_id | Integer | Foreign Key (users.id), Not Null (Denormalized) |
| total_amount | DECIMAL(12, 2) | Not Null |
| status | VARCHAR(50) | Default: "PENDING" (PAID, CANCELLED, COMPLETED) |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

### `order_details` (Heavy Payload)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| order_id | UUID | Primary Key, Foreign Key (orders.id) |
| quantity | DECIMAL(12, 2) | Not Null |
| price_breakdown | JSONB | {unit_price, delivery_fee, margin, tax} |
| delivery_snapshot | JSONB | {name, mobile, full_address, geo} |
| payment_meta | JSONB | {gateway, transaction_id, razorpay_order_id} |
| updated_at | TIMESTAMP | Default: NOW() |

### `deliveries` (Logistics Table)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| order_id | UUID | Foreign Key (orders.id), Not Null |
| transporter_id | Integer | Foreign Key (transporter_profiles.id), Nullable |
| status | VARCHAR(50) | Default: "PENDING" |
| tracking_meta | JSONB | {last_lat, last_lng, eta, otp_at_delivery} |
| delivery_proof | JSONB | {images: [], signature_url: ""} |
| dispatch_stage | VARCHAR(50) | Default: "AUTO_ASSIGN" |
| stage_expires_at | TIMESTAMP | Nullable |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

### `transporter_bids`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| delivery_id | UUID | Foreign Key (deliveries.id), Not Null |
| transporter_id | Integer | Foreign Key (transporter_profiles.id), Not Null |
| amount | Float | Not Null |
| idempotency_key | VARCHAR(100) | Unique |
| status | VARCHAR(20) | Default: "PENDING" |
| is_winner | Boolean | Default: False |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |
---

## 5. Wallet & Financial Systems

### `wallets` (Unified Balance Store)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| user_id | Integer | Foreign Key (users.id), Not Null |
| user_type | VARCHAR(20) | Not Null (FARMER, SELLER, BUYER, TRANSPORTER, PLATFORM) |
| balance | DECIMAL(12, 2) | Default: 0.00 |
| currency | VARCHAR(10) | Default: "INR" (Multi-currency ready) |
| status | VARCHAR(20) | Default: "ACTIVE" (FROZEN, CLOSED) |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

### `wallet_stats` (Lazy Loaded Metrics)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| wallet_id | UUID | Primary Key, Foreign Key (wallets.id) |
| total_earned | DECIMAL(12, 2) | Default: 0.00 |
| total_withdrawn | DECIMAL(12, 2) | Default: 0.00 |
| pending_payouts | DECIMAL(12, 2) | Default: 0.00 |
| updated_at | TIMESTAMP | Default: NOW() |

### `ledger_entries` (Universal Financial Ledger)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| wallet_id | UUID | Foreign Key (wallets.id), Index, Not Null |
| amount | DECIMAL(12, 2) | Not Null |
| balance_after | DECIMAL(12, 2) | Running Balance Snapshot |
| entry_type | VARCHAR(20) | Not Null (CREDIT, DEBIT) |
| category | VARCHAR(30) | Not Null (ORDER_PAYOUT, COMMISSION, REFUND, WITHDRAWAL) |
| idempotency_key | VARCHAR(100) | Unique (Financial Safety) |
| reference_id | UUID | Nullable (Order ID, Payout ID, etc.) |
| payout_request_id | UUID | Foreign Key (payout_requests.id), Nullable |
| status | VARCHAR(20) | Default: "PENDING" (SUCCESS, FAILED) |
| audit_meta | JSONB | {ip, request_id} |
| created_at | TIMESTAMP | Default: NOW() |

### `payout_requests` (Bank Gateway Store)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| wallet_id | UUID | Foreign Key (wallets.id), Not Null |
| amount | DECIMAL(12, 2) | Not Null |
| status | VARCHAR(20) | INITIATED, PROCESSING, SUCCESS, FAILED, RETURNED |
| bank_snapshot | JSONB | {account_no, ifsc, bank_name} |
| gateway_ref | VARCHAR(100) | External Payout ID (Razorpay/Cashfree) |
| failure_reason | TEXT | Nullable |
| created_at | TIMESTAMP | Default: NOW() |
| updated_at | TIMESTAMP | Default: NOW() |

---

## 6. Reputation & Analytics

### `reputation_metrics` (Trust Cache Layer)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| user_id | Integer | Primary Key, Foreign Key (users.id) |
| avg_rating | DECIMAL(3, 2) | Default: 5.00 (Zero-Latency Cache) |
| review_count | Integer | Default: 0 |
| credit_score | Integer | Default: 500 (Range 0-1000) |
| trust_breakdown | JSONB | {kyc_verified, success_rate, dispute_count} |
| last_recalculated | TIMESTAMP | Default: NOW() |

### `reviews` (Polymorphic & Media-Rich)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| order_id | UUID | Foreign Key (orders.id), Not Null |
| reviewer_id | Integer | Foreign Key (users.id), Not Null |
| target_id | UUID/Int | Not Null (User ID or Transporter ID) |
| target_type | VARCHAR(20) | Not Null (USER, TRANSPORTER, LISTING) |
| rating | Integer | Not Null (1-5) |
| review_content | TEXT | Nullable |
| media | JSONB | {images: [], video_url: ""} |
| status | VARCHAR(20) | Default: "PUBLISHED" (FLAGGED, HIDDEN) |
| created_at | TIMESTAMP | Default: NOW() |

### `admin_audit_logs` (Append-Only Event Stream)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| admin_id | Integer | Foreign Key (users.id), Not Null |
| action_code | VARCHAR(50) | Not Null (e.g., KYC_APPROVE, WALLET_ADJUST) |
| resource_id | UUID/Int | Not Null (The ID of the affected record) |
| resource_type | VARCHAR(30) | Not Null (USER, LISTING, ORDER, WALLET) |
| diff_payload | JSONB | {old_state: {}, new_state: {}} |
| context | JSONB | {ip, reason, user_agent, request_id} |
| created_at | TIMESTAMP | Default: NOW() |

---

## 7. Utility & Configuration

### `certifications` (Verified Documentation)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| owner_id | UUID/Int | Not Null (Farmer ID, Seller ID, etc.) |
| owner_type | VARCHAR(20) | Not Null (FARMER, SELLER, FACILITY) |
| cert_type | VARCHAR(50) | Not Null (e.g., ORGANIC, NPOP, FSSAI) |
| file_meta | JSONB | {url, type, checksum, size} |
| scope | JSONB | {applies_to_all: bool, crop_ids: []} |
| validity | JSONB | {issued_at, expires_at, is_lifetime} |
| status | VARCHAR(20) | Default: "PENDING" (VERIFIED, EXPIRED, REJECTED) |
| updated_at | TIMESTAMP | Default: NOW() |

### `demand_leads` (High-Performance Demand Engine)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| buyer_id | Integer | Foreign Key (users.id), Not Null |
| requirement_meta | JSONB | {crop_id, grade, quantity, unit} |
| pricing_target | JSONB | {min_price, max_price} |
| delivery_pref | JSONB | {location, required_date, mode} |
| status | VARCHAR(20) | Default: "ACTIVE" (MATCHED, EXPIRED) |
| created_at | TIMESTAMP | Default: NOW() |

### `notifications` (Multi-Channel Event Stream)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| recipient_id | Integer | Foreign Key (users.id), Not Null, Index |
| event_type | VARCHAR(50) | Not Null (ORDER_UPDATE, BID_PLACED) |
| data_payload | JSONB | {title, body, action_url, metadata} |
| channels | JSONB | {push: {sent: bool}, in_app: {read: bool}} |
| created_at | TIMESTAMP | Default: NOW() |

### `app_settings` (Dynamic Config)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| key | String | Primary Key, Index |
| value | JSONB | Not Null (Supports complex schemas) |
| env | VARCHAR(10) | Default: "PROD" (DEV, STAGING, PROD) |
| description | TEXT | Nullable |

### `wishlist`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| user_id | Integer | Foreign Key (users.id), Not Null |
| listing_id | UUID | Foreign Key (listings.id), Not Null |
| alert_price | DECIMAL(12, 2) | Nullable (For price-drop alerts) |
| created_at | TIMESTAMP | Default: NOW() |
| UNIQUE(user_id, listing_id) | | |

---

## 8. Pricing & Policy Rules

## 8. Pricing & Policy Rules

### `platform_rules` (Versioning Policy Engine)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| rule_type | VARCHAR(50) | Not Null (LOGISTICS, COMMISSION, CATEGORY_POLICY) |
| scope | JSONB | {category_id, region_id, user_tier} |
| config_payload | JSONB | {base_fee, tax_pct, km_rate, tiers: []} |
| valid_from | TIMESTAMP | Not Null |
| valid_to | TIMESTAMP | Nullable |
| is_active | BOOLEAN | Default: TRUE |
| created_at | TIMESTAMP | Default: NOW() |

### `transaction_fees` (Unified Fee Ledger)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| order_id | UUID | Foreign Key (orders.id), Not Null |
| ledger_id | UUID | Foreign Key (ledger_entries.id), Not Null |
| fee_type | VARCHAR(30) | Not Null (COMMISSION, PARTICIPATION, LOGISTICS) |
| amount | DECIMAL(12, 2) | Not Null |
| breakdown | JSONB | {base, tax, formula_version} |
| created_at | TIMESTAMP | Default: NOW() |

### `promotions` (Targeted Marketing Engine)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| promo_code | VARCHAR(50) | Unique, Nullable |
| target_id | UUID | (Listing ID or Category ID) |
| target_type | VARCHAR(20) | LISTING, CATEGORY, REGION |
| config | JSONB | {discount_pct, platform_margin_pct, max_cap} |
| usage_limit | INTEGER | Nullable |
| current_usage | INTEGER | Default: 0 |
| start_time | TIMESTAMP | Not Null |
| end_time | TIMESTAMP | Not Null |
| is_active | BOOLEAN | Default: TRUE |

### `market_intelligence` (Price History Store)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| id | UUID | Primary Key, Default: uuid4 |
| crop_id | UUID | Not Null, Index |
| region_id | VARCHAR(100) | Not Null, Index |
| price_data | JSONB | {min, max, modal, source_name} |
| confidence_score | Integer | Default: 100 |
| observed_at | TIMESTAMP | Default: NOW() |
