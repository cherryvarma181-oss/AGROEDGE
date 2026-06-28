import sys
import os

# Add parent directories to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

try:
    print("Testing FastAPI app initialization and model/schema parsing...")
    from app.main import app
    print("FastAPI app loaded successfully! No import or parsing errors found.")
except Exception as e:
    print("CRITICAL ERROR: Failed to initialize FastAPI application!")
    import traceback
    traceback.print_exc()
    sys.exit(1)
