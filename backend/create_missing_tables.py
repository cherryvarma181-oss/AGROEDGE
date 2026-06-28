from app.db.session import engine, Base
# Import base to ensure all models are loaded
import app.db.base

print("Creating missing tables...")
Base.metadata.create_all(bind=engine)
print("Done!")
