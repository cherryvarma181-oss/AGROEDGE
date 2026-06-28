-- =====================================================
-- ENUM TYPES
-- =====================================================

CREATE TYPE profile_status_enum AS ENUM (
    'Approved',
    'Pending',
    'Not Applied'
);

-- =====================================================
-- USERS TABLE
-- =====================================================

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) UNIQUE,

    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    last_name VARCHAR(100) NOT NULL,
    gender VARCHAR(20) NOT NULL,

    mobile_number VARCHAR(20) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE,
    hashed_password TEXT,

    preferred_language VARCHAR(50) NOT NULL,
    date_of_birth TIMESTAMP,

    address JSONB DEFAULT '{}'::jsonb,

    photo_url TEXT,
    photo_verified BOOLEAN DEFAULT FALSE,

    id_type VARCHAR(50),
    id_number TEXT,
    id_document_url TEXT,
    id_verified BOOLEAN DEFAULT FALSE,

    kyc_tier VARCHAR(50) DEFAULT 'Tier 1',
    rejection_reason TEXT,
    face_confidence VARCHAR(50),

    bank_accounts JSONB DEFAULT '{}'::jsonb,

    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- FARMERS TABLE
-- =====================================================

CREATE TABLE farmers (
    farmer_id UUID PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),

    education_level VARCHAR(100) NOT NULL,
    farming_experience_years INTEGER NOT NULL,

    location JSONB DEFAULT '{}'::jsonb,

    profile_status profile_status_enum DEFAULT 'Pending',

    total_landholding DECIMAL(10,2) NOT NULL,
    soil_test_history BOOLEAN NOT NULL,
    irrigation_type VARCHAR(100) NOT NULL,
    farming_type VARCHAR(100),

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- SELLERS TABLE
-- =====================================================

CREATE TABLE sellers (
    seller_id UUID PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),

    education_level VARCHAR(100) NOT NULL,

    location JSONB DEFAULT '{}'::jsonb,

    profile_status profile_status_enum DEFAULT 'Pending',

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- BUYERS TABLE
-- =====================================================

CREATE TABLE buyers (
    buyer_id UUID PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),

    buyer_type VARCHAR(100),

    profile_status profile_status_enum DEFAULT 'Pending',

    current_day_reward DECIMAL(12,2) DEFAULT 0.00,
    last_reward_date TIMESTAMP,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TRANSPORTER PROFILES TABLE
-- =====================================================

CREATE TABLE transporter_profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE REFERENCES users(id),

    business_name VARCHAR(255) NOT NULL,
    business_type VARCHAR(50) NOT NULL,

    vehicle_type VARCHAR(50) NOT NULL,
    vehicle_number VARCHAR(50) NOT NULL,
    capacity_kg FLOAT NOT NULL,

    service_radius_km INTEGER DEFAULT 50,
    service_area VARCHAR(255),

    profile_status profile_status_enum DEFAULT 'Pending',

    is_available BOOLEAN DEFAULT TRUE,

    location JSONB DEFAULT '{}'::jsonb,

    documents JSONB DEFAULT '{}'::jsonb,

    ratings JSONB DEFAULT '{
        "rating": 5.0,
        "success_rate": 100.0,
        "acceptance_rate": 100.0,
        "on_time_rate": 100.0,
        "trust_score": 0.0
    }'::jsonb,

    total_completed_trips INTEGER DEFAULT 0,
    is_veteran BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- LISTINGS (ULTRA-LEAN DISCOVERY TABLE)
-- =====================================================

CREATE TABLE listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id INTEGER NOT NULL REFERENCES users(id),
    category_id UUID,
    product_id UUID,

    title VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'PENDING',
    transaction_mode VARCHAR(50) DEFAULT 'SELL',
    price_type VARCHAR(50) DEFAULT 'FIXED',

    base_price DECIMAL(12,2) NOT NULL,
    quantity DECIMAL(12,2) NOT NULL,
    unit VARCHAR(20) NOT NULL,

    state VARCHAR(100),
    district VARCHAR(100),

    thumbnail_url TEXT,
    is_promoted BOOLEAN DEFAULT FALSE,
    is_exportable BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_listings_discovery ON listings(status, state, district);

-- =====================================================
-- LISTING STATS (HIGH-CONCURRENCY TABLE)
-- =====================================================

CREATE TABLE listing_stats (
    listing_id UUID PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
    current_highest_bid DECIMAL(12,2) DEFAULT 0.00,
    total_bids INTEGER DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- LISTING DETAILS (HEAVY DATA TABLE)
-- =====================================================

CREATE TABLE listing_details (
    listing_id UUID PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
    description TEXT,

    media JSONB DEFAULT '{}'::jsonb,
    pickup_full_address JSONB DEFAULT '{}'::jsonb,
    trade_configs JSONB DEFAULT '{}'::jsonb,
    attributes JSONB DEFAULT '{}'::jsonb,
    auction_logic JSONB DEFAULT '{}'::jsonb,
    timeline JSONB DEFAULT '{}'::jsonb,

    rejection_reason TEXT,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- BIDS TABLE (AUDIT-STREAM OPTIMIZED)
-- =====================================================

CREATE TABLE bids (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL REFERENCES listings(id),
    bidder_id INTEGER NOT NULL REFERENCES users(id),
    amount DECIMAL(12,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE', 
    
    idempotency_key VARCHAR(100) UNIQUE, 
    audit_trail JSONB DEFAULT '{}'::jsonb, 
    
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_bids_listing_amount ON bids(listing_id, amount DESC);

-- =====================================================
-- ORDERS TABLE (LEAN DISCOVERY)
-- =====================================================

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL REFERENCES listings(id),
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    seller_id INTEGER NOT NULL REFERENCES users(id),
    
    total_amount DECIMAL(12,2) NOT NULL,
    status VARCHAR(50) DEFAULT 'PENDING', 
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- ORDER DETAILS (HEAVY PAYLOAD)
-- =====================================================

CREATE TABLE order_details (
    order_id UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
    quantity DECIMAL(12,2) NOT NULL,
    
    price_breakdown JSONB DEFAULT '{}'::jsonb,
    delivery_snapshot JSONB DEFAULT '{}'::jsonb,
    payment_meta JSONB DEFAULT '{}'::jsonb,
    
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- AUCTION WINNERS TABLE (LIFECYCLE-LINKED)
-- =====================================================

CREATE TABLE auction_winners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL REFERENCES listings(id),
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    bid_id UUID NOT NULL REFERENCES bids(id),
    order_id UUID REFERENCES orders(id),
    
    rank INTEGER DEFAULT 1,
    status VARCHAR(50) DEFAULT 'PENDING', 
    
    confirmation_deadline TIMESTAMP NOT NULL,
    confirmed_at TIMESTAMP,
    
    system_meta JSONB DEFAULT '{}'::jsonb, 
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_auction_winners_listing_rank ON auction_winners(listing_id, rank);

-- =====================================================
-- DELIVERIES TABLE (LOGISTICS)
-- =====================================================

CREATE TABLE deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id),
    transporter_id INTEGER REFERENCES transporter_profiles(id),
    
    status VARCHAR(50) DEFAULT 'PENDING',
    
    tracking_meta JSONB DEFAULT '{}'::jsonb,
    delivery_proof JSONB DEFAULT '{}'::jsonb,
    
    dispatch_stage VARCHAR(50) DEFAULT 'AUTO_ASSIGN',
    stage_expires_at TIMESTAMP,
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- UNIFIED WALLET SYSTEM
-- =====================================================

CREATE TABLE wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INTEGER NOT NULL REFERENCES users(id),
    user_type VARCHAR(20) NOT NULL, 
    
    balance DECIMAL(12,2) DEFAULT 0.00,
    currency VARCHAR(10) DEFAULT 'INR',
    status VARCHAR(20) DEFAULT 'ACTIVE', 
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(user_id, user_type)
);

-- =====================================================
-- PAYOUT REQUESTS (BANK GATEWAY)
-- =====================================================

CREATE TABLE payout_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_id UUID NOT NULL REFERENCES wallets(id),
    amount DECIMAL(12,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'INITIATED', 
    
    bank_snapshot JSONB NOT NULL, 
    gateway_ref VARCHAR(100), 
    
    failure_reason TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- UNIVERSAL FINANCIAL LEDGER
-- =====================================================

CREATE TABLE ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_id UUID NOT NULL REFERENCES wallets(id),
    payout_request_id UUID REFERENCES payout_requests(id),
    
    amount DECIMAL(12,2) NOT NULL,
    balance_after DECIMAL(12,2) NOT NULL, 
    
    entry_type VARCHAR(20) NOT NULL, 
    category VARCHAR(30) NOT NULL, 
    
    idempotency_key VARCHAR(100) UNIQUE, 
    reference_id UUID, 
    
    status VARCHAR(20) DEFAULT 'PENDING',
    audit_meta JSONB DEFAULT '{}'::jsonb, 
    
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_ledger_wallet_history ON ledger_entries(wallet_id, created_at DESC);

-- =====================================================
-- REPUTATION METRICS (TRUST CACHE)
-- =====================================================

CREATE TABLE reputation_metrics (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    avg_rating DECIMAL(3,2) DEFAULT 5.00,
    review_count INTEGER DEFAULT 0,
    credit_score INTEGER DEFAULT 500, 
    
    trust_breakdown JSONB DEFAULT '{}'::jsonb,
    last_recalculated TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- REVIEWS (POLYMORPHIC)
-- =====================================================

CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id),
    reviewer_id INTEGER NOT NULL REFERENCES users(id),
    
    target_id UUID NOT NULL, 
    target_type VARCHAR(20) NOT NULL, 
    
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_content TEXT,
    
    media JSONB DEFAULT '{}'::jsonb, 
    status VARCHAR(20) DEFAULT 'PUBLISHED', 
    
    created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- ADMIN AUDIT LOGS (APPEND-ONLY EVENT STREAM)
-- =====================================================

CREATE TABLE admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id INTEGER NOT NULL REFERENCES users(id),
    
    action_code VARCHAR(50) NOT NULL, 
    resource_id VARCHAR(255) NOT NULL, 
    resource_type VARCHAR(30) NOT NULL, 
    
    diff_payload JSONB DEFAULT '{}'::jsonb,
    context JSONB DEFAULT '{}'::jsonb,
    
    created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- CERTIFICATIONS (POLYMORPHIC VERIFIED DOCS)
-- =====================================================

CREATE TABLE certifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id VARCHAR(255) NOT NULL, 
    owner_type VARCHAR(20) NOT NULL, 
    
    cert_type VARCHAR(50) NOT NULL,
    file_meta JSONB DEFAULT '{}'::jsonb, 
    scope JSONB DEFAULT '{}'::jsonb, 
    validity JSONB DEFAULT '{}'::jsonb, 
    
    status VARCHAR(20) DEFAULT 'PENDING', 
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- DEMAND LEADS (MATCHING ENGINE)
-- =====================================================

CREATE TABLE demand_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    
    requirement_meta JSONB DEFAULT '{}'::jsonb, 
    pricing_target JSONB DEFAULT '{}'::jsonb, 
    delivery_pref JSONB DEFAULT '{}'::jsonb, 
    
    status VARCHAR(20) DEFAULT 'ACTIVE', 
    created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- NOTIFICATIONS (EVENT STREAM)
-- =====================================================

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id INTEGER NOT NULL REFERENCES users(id),
    
    event_type VARCHAR(50) NOT NULL, 
    data_payload JSONB DEFAULT '{}'::jsonb, 
    channels JSONB DEFAULT '{}'::jsonb, 
    
    created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- APP SETTINGS (DYNAMIC CONFIG)
-- =====================================================

CREATE TABLE app_settings (
    key VARCHAR(255) PRIMARY KEY,
    value JSONB NOT NULL,
    env VARCHAR(10) DEFAULT 'PROD',
    description TEXT,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- WISHLIST (ALERTS READY)
-- =====================================================

CREATE TABLE wishlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INTEGER NOT NULL REFERENCES users(id),
    listing_id UUID NOT NULL REFERENCES listings(id),
    
    alert_price DECIMAL(12,2),
    created_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(user_id, listing_id)
);

-- =====================================================
-- PLATFORM RULES (VERSIONING POLICY ENGINE)
-- =====================================================

CREATE TABLE platform_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_type VARCHAR(50) NOT NULL, -- LOGISTICS, COMMISSION, CATEGORY_POLICY
    scope JSONB DEFAULT '{}'::jsonb, -- { category_id, region_id, user_tier }
    config_payload JSONB NOT NULL, -- { base_fee, tax_pct, km_rate, tiers: [] }
    
    valid_from TIMESTAMP NOT NULL,
    valid_to TIMESTAMP,
    
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_rules_lookup ON platform_rules(rule_type, valid_from, valid_to);

-- =====================================================
-- TRANSACTION FEES (UNIFIED FEE LEDGER)
-- =====================================================

CREATE TABLE transaction_fees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id),
    ledger_id UUID NOT NULL REFERENCES ledger_entries(id),
    
    fee_type VARCHAR(30) NOT NULL, -- COMMISSION, PARTICIPATION, LOGISTICS
    amount DECIMAL(12,2) NOT NULL,
    breakdown JSONB DEFAULT '{}'::jsonb, -- { base, tax, formula_version }
    
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_fees_order ON transaction_fees(order_id);

-- =====================================================
-- PROMOTIONS (TARGETED MARKETING ENGINE)
-- =====================================================

CREATE TABLE promotions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    promo_code VARCHAR(50) UNIQUE,
    
    target_id UUID, -- Listing ID or Category ID
    target_type VARCHAR(20), -- LISTING, CATEGORY, REGION
    
    config JSONB NOT NULL, -- { discount_pct, platform_margin_pct, max_cap }
    usage_limit INTEGER,
    current_usage INTEGER DEFAULT 0,
    
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- MARKET INTELLIGENCE (PRICE HISTORY STORE)
-- =====================================================

CREATE TABLE market_intelligence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crop_id UUID NOT NULL,
    region_id VARCHAR(100) NOT NULL,
    
    price_data JSONB NOT NULL, -- { min, max, modal, source_name }
    confidence_score INTEGER DEFAULT 100,
    
    observed_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_market_intel_lookup ON market_intelligence(crop_id, region_id, observed_at DESC);
