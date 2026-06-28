import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')))

from sqlalchemy import text
from app.db.session import engine

migration_stmts = [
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
]

def run_migrations():
    with engine.connect() as conn:
        for stmt in migration_stmts:
            print(f"Executing: {stmt[:50]}...")
            conn.execute(text(stmt))
        conn.commit()
    print("Migrations successful.")

if __name__ == "__main__":
    run_migrations()
