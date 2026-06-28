import sys
import os
from sqlalchemy import text

# Add the parent directory of backend/app to sys.path so we can import app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from app.db.session import engine

def main():
    print("Connecting to the database to drop columns: two_factor_enabled, last_login_ip...")
    with engine.connect() as conn:
        # Drop columns from users table if they exist
        conn.execute(text("ALTER TABLE users DROP COLUMN IF EXISTS two_factor_enabled;"))
        conn.execute(text("ALTER TABLE users DROP COLUMN IF EXISTS last_login_ip;"))
        conn.commit()
        print("Columns dropped successfully!")

        # Verify columns in the users table now
        result = conn.execute(text("""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'users';
        """))
        columns = [row[0] for row in result.fetchall()]
        print("Current columns in 'users' table:")
        for col in sorted(columns):
            print(f"- {col}")

if __name__ == "__main__":
    main()
