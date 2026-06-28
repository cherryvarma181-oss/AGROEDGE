# trigger reload
from fastapi import FastAPI, Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware
from datetime import datetime

from app.db import base # Ensures all models are registered
from app.api.router import api_router
from app.config.settings import settings

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)
print(f"DEBUG: API_V1_STR is '{settings.API_V1_STR}'")

# Explicit CORS origins for development
origins = [
        "*"
]

# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=origins,
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# WebSocket routes moved to app.api.v1.ws_router
from app.core.sockets import manager
app.include_router(api_router, prefix=settings.API_V1_STR)

# Serve static files from uploads directory
import os
uploads_dir = os.path.join(os.getcwd(), "uploads")
if not os.path.exists(uploads_dir):
    os.makedirs(uploads_dir)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    import traceback
    import os
    from fastapi.responses import JSONResponse
    
    log_path = os.path.join(os.getcwd(), "runtime_error.log")
    with open(log_path, "a") as f:
        f.write(f"\n--- {datetime.now()} ---\n")
        f.write(f"URL: {request.url}\n")
        f.write(f"METHOD: {request.method}\n")
        f.write(f"ERROR: {str(exc)}\n")
        f.write(traceback.format_exc())
        
    origin = request.headers.get("origin", "*")
    headers = {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true" if origin != "*" else "false",
        "Access-Control-Allow-Methods": "*",
        "Access-Control-Allow-Headers": "*",
    }
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal Server Error: {str(exc)}"},
        headers=headers
    )

from fastapi.responses import JSONResponse

@app.get("/")
def root():
    return {"message": "API is running"}

@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    return Response(status_code=204)

from sqlalchemy.orm import Session
from fastapi import Depends
from app.api.dependencies import get_db
from app.models.listing import Listing

@app.get("/sitemap.xml", include_in_schema=False)
def generate_sitemap(db: Session = Depends(get_db)):
    base_url = "https://vamancropscience.com"
    listings = db.query(Listing).filter(
        Listing.status.in_(['ACTIVE', 'SCHEDULED'])
    ).all()
    
    xml_content = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml_content += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    
    static_urls = ["/", "/marketplace", "/login", "/register", "/about"]
    for url in static_urls:
        xml_content += '  <url>\n'
        xml_content += f'    <loc>{base_url}{url}</loc>\n'
        xml_content += '    <changefreq>daily</changefreq>\n'
        xml_content += '    <priority>1.0</priority>\n'
        xml_content += '  </url>\n'
        
    for listing in listings:
        xml_content += '  <url>\n'
        xml_content += f'    <loc>{base_url}/product/{listing.id}</loc>\n'
        xml_content += '    <changefreq>hourly</changefreq>\n'
        xml_content += '    <priority>0.8</priority>\n'
        xml_content += '  </url>\n'
        
    xml_content += '</urlset>'
    return Response(content=xml_content, media_type="application/xml")

@app.get("/robots.txt", include_in_schema=False)
def generate_robots():
    content = "User-agent: *\n"
    content += "Allow: /\n"
    content += "Disallow: /admin-dashboard\n"
    content += "Disallow: /farmer-dashboard\n"
    content += "Disallow: /buyer-dashboard\n"
    content += "Disallow: /seller-dashboard\n\n"
    content += "Sitemap: https://api.vamancropscience.com/sitemap.xml\n"
    return Response(content=content, media_type="text/plain")

@app.on_event("startup")
async def startup_event():
    # Dispose of any database connection pool inherited from the parent process (uvicorn master process)
    from app.db.session import engine
    engine.dispose()

    # Capture the running loop for Global WebSocket broadcasting
    import asyncio
    manager.set_loop(asyncio.get_running_loop())
    
    # Connect to PostgreSQL Pub/Sub for cross-worker WebSocket events
    from app.core.pubsub import pubsub
    await pubsub.connect()
    
    # ---------------------------------------------------------------
    # MIGRATION CONTROL
    # In your .env file set:
    #   RUN_MIGRATIONS=true   # set true only on prod or migration owner
    #   RUN_MIGRATIONS=false  # all other devs (default, safe)
    # ---------------------------------------------------------------
    import os
    run_migrations = os.getenv("RUN_MIGRATIONS", "false").strip().lower() == "true"

    if not run_migrations:
        print("Skipping migrations (RUN_MIGRATIONS is not true)", flush=True)
    else:
        try:
            from sqlalchemy import text
            from app.db.session import engine
            
            with engine.connect() as conn:
                migration_needed = True
                try:
                    # locked_balance column in farmer_wallets checks if the latest dispute migrations have run
                    result = conn.execute(text(
                        "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'farmer_wallets' AND column_name = 'locked_balance')"
                    ))
                    if result.scalar():
                        migration_needed = False
                        print("Database is up-to-date. Skipping migrations.", flush=True)
                except Exception as e:
                    print(f"Failed to check migration status: {e}", flush=True)

                if migration_needed:
                    print("Running database migrations...", flush=True)
                    migration_stmts = [
                        "DO $$ BEGIN CREATE TYPE user_role AS ENUM ('buyer', 'seller', 'transporter', 'admin', 'farmer', 'superadmin'); EXCEPTION WHEN duplicate_object THEN null; END $$;",
                        "ALTER TABLE users ADD COLUMN IF NOT EXISTS roles user_role[] DEFAULT ARRAY[]::user_role[]",
                        "UPDATE users SET roles = ARRAY[role::user_role] WHERE EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='role') AND role IS NOT NULL AND role != ''",
                        "ALTER TABLE users DROP COLUMN IF EXISTS role",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS pickup_lat DOUBLE PRECISION",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS pickup_lng DOUBLE PRECISION",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS dropoff_lat DOUBLE PRECISION",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS dropoff_lng DOUBLE PRECISION",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS last_transporter_lat DOUBLE PRECISION",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS last_transporter_lng DOUBLE PRECISION",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS estimated_price DOUBLE PRECISION",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS winning_bid_id VARCHAR",
                        "ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS remarks VARCHAR",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS weight_in_kg DOUBLE PRECISION DEFAULT 1.0",
                        "UPDATE listings SET weight_in_kg = 1.0 WHERE weight_in_kg IS NULL",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_name VARCHAR",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_country VARCHAR DEFAULT 'India'",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_state VARCHAR",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_district VARCHAR",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_village VARCHAR",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_pincode VARCHAR",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_lat DOUBLE PRECISION",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_lng DOUBLE PRECISION",
                        "ALTER TABLE transporter_bids ADD COLUMN IF NOT EXISTS is_winner BOOLEAN DEFAULT FALSE",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12, 2) DEFAULT 0.00",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS total_amount NUMERIC(12, 2)",
                        "ALTER TABLE farmers ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) UNIQUE",
                        "ALTER TABLE sellers ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) UNIQUE",
                        "ALTER TABLE buyers ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) UNIQUE",
                        """CREATE TABLE IF NOT EXISTS certifications (
                            cert_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            farmer_id UUID REFERENCES farmers(farmer_id) ON DELETE CASCADE,
                            seller_id UUID REFERENCES sellers(seller_id) ON DELETE CASCADE,
                            cert_type VARCHAR NOT NULL,
                            cert_name VARCHAR,
                            cert_number VARCHAR,
                            issuer VARCHAR NOT NULL,
                            applies_to_all_crops BOOLEAN NOT NULL DEFAULT TRUE,
                            crop_names TEXT,
                            issue_date DATE NOT NULL,
                            is_non_expirable BOOLEAN NOT NULL DEFAULT FALSE,
                            expiry_date DATE,
                            file_url VARCHAR NOT NULL,
                            status VARCHAR NOT NULL DEFAULT 'PENDING',
                            admin_notes TEXT,
                            reviewed_by INTEGER REFERENCES users(id),
                            reviewed_at TIMESTAMPTZ,
                            created_at TIMESTAMPTZ DEFAULT NOW(),
                            updated_at TIMESTAMPTZ
                        )""",
                        "CREATE INDEX IF NOT EXISTS ix_certifications_farmer_id ON certifications(farmer_id)",
                        "CREATE INDEX IF NOT EXISTS ix_certifications_seller_id ON certifications(seller_id)",
                        "CREATE INDEX IF NOT EXISTS ix_certifications_status ON certifications(status)",
                        """CREATE TABLE IF NOT EXISTS reviews (
                            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
                            reviewer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                            reviewee_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                            rating INTEGER NOT NULL,
                            review_text TEXT,
                            is_flagged INTEGER DEFAULT 0,
                            created_at TIMESTAMPTZ DEFAULT NOW(),
                            unique(order_id, reviewer_id)
                        )""",
                        "CREATE INDEX IF NOT EXISTS ix_reviews_order_id ON reviews(order_id)",
                        "CREATE INDEX IF NOT EXISTS ix_reviews_reviewer_id ON reviews(reviewer_id)",
                        "CREATE INDEX IF NOT EXISTS ix_reviews_reviewee_id ON reviews(reviewee_id)",
                        """CREATE TABLE IF NOT EXISTS addresses (
                            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                            role VARCHAR NOT NULL,
                            label VARCHAR,
                            house_no VARCHAR,
                            street VARCHAR,
                            landmark VARCHAR,
                            area VARCHAR,
                            city VARCHAR,
                            district VARCHAR,
                            state VARCHAR,
                            pincode VARCHAR,
                            latitude DOUBLE PRECISION,
                            longitude DOUBLE PRECISION,
                            place_id VARCHAR,
                            is_default BOOLEAN DEFAULT FALSE,
                            created_at TIMESTAMPTZ DEFAULT NOW(),
                            updated_at TIMESTAMPTZ
                        )""",
                        "CREATE INDEX IF NOT EXISTS ix_addresses_user_id ON addresses(user_id)",
                        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS pickup_address_id UUID REFERENCES addresses(id) ON DELETE SET NULL",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS pickup_address_id UUID REFERENCES addresses(id) ON DELETE SET NULL",
                        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_address_id UUID REFERENCES addresses(id) ON DELETE SET NULL",
                        """CREATE TABLE IF NOT EXISTS credit_score_logs (
                            id SERIAL PRIMARY KEY,
                            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                            old_score INTEGER NOT NULL,
                            new_score INTEGER NOT NULL,
                            reason VARCHAR NOT NULL,
                            reference_id VARCHAR,
                            timestamp TIMESTAMPTZ DEFAULT NOW()
                        )""",
                        "CREATE INDEX IF NOT EXISTS ix_credit_score_logs_user_id ON credit_score_logs(user_id)",
                        # ── Dispute Management ──────────────────────────────────
                        "ALTER TABLE farmer_wallets      ADD COLUMN IF NOT EXISTS locked_balance NUMERIC(12,2) DEFAULT 0.00",
                        "ALTER TABLE seller_wallets      ADD COLUMN IF NOT EXISTS locked_balance NUMERIC(12,2) DEFAULT 0.00",
                        "ALTER TABLE transporter_wallets ADD COLUMN IF NOT EXISTS locked_balance NUMERIC(12,2) DEFAULT 0.00",
                        """CREATE TABLE IF NOT EXISTS disputes (
                            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
                            raised_by_id INTEGER REFERENCES users(id),
                            against_user_id INTEGER REFERENCES users(id),
                            issue_type VARCHAR NOT NULL,
                            severity VARCHAR DEFAULT 'MEDIUM',
                            tier INTEGER DEFAULT 1,
                            status VARCHAR DEFAULT 'OPEN',
                            resolution VARCHAR,
                            refund_amount NUMERIC(12,2),
                            locked_amount NUMERIC(12,2),
                            claimant_summary TEXT,
                            admin_notes TEXT,
                            sla_deadline TIMESTAMPTZ,
                            resolved_at TIMESTAMPTZ,
                            appealed_at TIMESTAMPTZ,
                            created_at TIMESTAMPTZ DEFAULT NOW(),
                            updated_at TIMESTAMPTZ
                        )""",
                        "CREATE INDEX IF NOT EXISTS ix_disputes_order_id ON disputes(order_id)",
                        "CREATE INDEX IF NOT EXISTS ix_disputes_raised_by ON disputes(raised_by_id)",
                        "CREATE INDEX IF NOT EXISTS ix_disputes_against ON disputes(against_user_id)",
                        "CREATE INDEX IF NOT EXISTS ix_disputes_status ON disputes(status)",
                        """CREATE TABLE IF NOT EXISTS dispute_evidence (
                            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            dispute_id UUID REFERENCES disputes(id) ON DELETE CASCADE,
                            submitted_by INTEGER REFERENCES users(id),
                            role VARCHAR NOT NULL,
                            file_url VARCHAR NOT NULL,
                            file_type VARCHAR NOT NULL,
                            created_at TIMESTAMPTZ DEFAULT NOW()
                        )""",
                        "CREATE INDEX IF NOT EXISTS ix_dispute_evidence_dispute ON dispute_evidence(dispute_id)",
                        """CREATE TABLE IF NOT EXISTS dispute_messages (
                            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            dispute_id UUID REFERENCES disputes(id) ON DELETE CASCADE,
                            sender_id INTEGER REFERENCES users(id),
                            message TEXT NOT NULL,
                            is_admin BOOLEAN DEFAULT FALSE,
                            is_system BOOLEAN DEFAULT FALSE,
                            created_at TIMESTAMPTZ DEFAULT NOW()
                        )""",
                        "CREATE INDEX IF NOT EXISTS ix_dispute_messages_dispute ON dispute_messages(dispute_id)",
                        """CREATE TABLE IF NOT EXISTS dispute_audit_logs (
                            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            dispute_id UUID REFERENCES disputes(id),
                            action VARCHAR NOT NULL,
                            performed_by INTEGER REFERENCES users(id),
                            old_value JSONB,
                            new_value JSONB,
                            ip_address VARCHAR,
                            created_at TIMESTAMPTZ DEFAULT NOW()
                        )""",
                        "CREATE INDEX IF NOT EXISTS ix_dispute_audit_dispute ON dispute_audit_logs(dispute_id)",
                    ]

                    for stmt in migration_stmts:
                        try:
                            conn.execute(text(stmt))
                        except Exception:
                            pass

                    conn.commit()
                    print("Database migrations complete.", flush=True)

        except Exception as e:
            print(f"Migration error: {e}", flush=True)
    
    # Start the background scheduler for scheduled selling
    from app.services.scheduler_service import scheduler_service
    scheduler_service.start()


@app.on_event("shutdown")
async def shutdown_event():
    from app.core.pubsub import pubsub
    await pubsub.disconnect()

