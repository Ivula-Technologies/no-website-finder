"""cPanel starts the app from this file (Setup Python App). Set APP_PASSWORD there."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ["HOSTED"] = "1"  # always ask for the password
# Shared hosting has little memory, so go gently. All can be changed in cPanel.
os.environ.setdefault("ARROW_DEFAULT_MEMORY_POOL", "system")
os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("WORKERS", "2")
os.environ.setdefault("MAX_PLACES", "530000")

from app import app as application  # noqa: E402,F401
