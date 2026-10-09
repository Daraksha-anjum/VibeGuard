import os
import shutil
import sys
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DEMO_TARGET_DIR = BASE_DIR / "demo-target"
VULNERABLE_DIR = DEMO_TARGET_DIR / "vulnerable"
WORKING_DIR = DEMO_TARGET_DIR / "working"

def reset_demo():
    print("[VibeGuard Reset] Restoring demo-target/working/ from canonical vulnerable baseline...")
    
    # 1. Remove existing working directory
    if WORKING_DIR.exists():
        shutil.rmtree(WORKING_DIR)
    
    # 2. Copy pristine vulnerable baseline to working directory
    shutil.copytree(VULNERABLE_DIR, WORKING_DIR)
    print("[VibeGuard Reset] Copied fresh vulnerable files to working directory.")
    
    # 3. Initialize fresh database in working directory
    db_file = WORKING_DIR / "demo_notes.db"
    if db_file.exists():
        db_file.unlink()

    print("[VibeGuard Reset] Demo target state restored to 100% clean vulnerable baseline.")

if __name__ == "__main__":
    reset_demo()
