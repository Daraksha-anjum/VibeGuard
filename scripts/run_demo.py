import subprocess
import sys
import time
import os
import signal
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
NODE_EXE = r"C:\Users\DELL\AppData\Local\ms-playwright-go\1.57.0\node.exe"
NPM_CMD = r"D:\my files\Desktop\npm.cmd"

# Prepend node directory to PATH
node_dir = str(Path(NODE_EXE).parent)
os.environ["PATH"] = f"{node_dir};{os.environ.get('PATH', '')}"

def run_demo():
    print("=" * 65)
    print("  🛡️  VIBEGUARD — 1-CLICK DEMO LAUNCHER (NEXORA 2026)")
    print("=" * 65)

    # 1. Ensure clean working directory
    print("[1/4] Restoring demo target to clean vulnerable baseline...")
    from reset_demo import reset_demo
    reset_demo()

    # 2. Start Demo Target
    print("\n[2/4] Starting Demo Target on http://localhost:5001 ...")
    demo_target_script = str(BASE_DIR / "demo-target" / "working" / "server.js")
    demo_proc = subprocess.Popen(
        [NODE_EXE, "--watch", demo_target_script],
        cwd=str(BASE_DIR / "demo-target" / "working")
    )

    # 3. Start Backend API
    print("\n[3/4] Starting FastAPI Backend on http://localhost:8000 ...")
    backend_proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=str(BASE_DIR / "backend")
    )

    # 4. Start Frontend
    print("\n[4/4] Starting Frontend Dev Server on http://localhost:5173 ...")
    frontend_proc = subprocess.Popen(
        [NPM_CMD, "run", "dev"],
        cwd=str(BASE_DIR / "frontend"),
        env=os.environ
    )

    time.sleep(2)
    print("\n" + "=" * 65)
    print("  🚀 ALL SERVICES RUNNING:")
    print("  • Frontend UI:    http://localhost:5173")
    print("  • Backend API:    http://localhost:8000/docs")
    print("  • Demo Target:    http://localhost:5001")
    print("  • Health Status:  http://localhost:8000/health")
    print("=" * 65)
    print("  Press Ctrl+C to stop all services.\n")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n[Shutting down all services...]")
        demo_proc.terminate()
        backend_proc.terminate()
        frontend_proc.terminate()
        print("[Shutdown complete]")

if __name__ == "__main__":
    run_demo()
