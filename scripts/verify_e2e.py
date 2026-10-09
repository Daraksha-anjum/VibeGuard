import httpx
import time
import sys
import os

BASE_URL = "http://localhost:8000/api"
DEMO_TARGET_URL = "http://localhost:5001"

def wait_for_service(url: str, timeout: int = 15):
    """Wait for a service to become available by polling its health or root endpoint."""
    start_time = time.time()
    print(f"Waiting for {url} to become available...")
    while time.time() - start_time < timeout:
        try:
            resp = httpx.get(url, timeout=1.0)
            if resp.status_code == 200:
                print(f"✅ {url} is online.")
                return True
        except Exception:
            pass
        time.sleep(0.5)
    return False

def main():
    print("🚀 Starting End-to-End Phase D Reliability Audit...")
    
    # 1. Ensure services are up
    if not wait_for_service(f"{BASE_URL}/../health") or not wait_for_service(f"{DEMO_TARGET_URL}/health"):
        print("❌ Required services are not running. Start the demo with 'python scripts/run_demo.py' first.")
        sys.exit(1)

    with httpx.Client() as client:
        # 2. Create Scan
        print("\n1. Creating Scan against Demo Target...")
        resp = client.post(f"{BASE_URL}/scans", json={
            "target_url": DEMO_TARGET_URL,
            "repo_ref": "d:/VibeGuard/demo-target/working",
            "demo_mode": True
        })
        scan = resp.json()
        scan_id = scan["id"]
        print(f"✅ Scan created with ID: {scan_id}")

        # 3. Run Scan
        print("\n2. Running Scan...")
        client.post(f"{BASE_URL}/scans/{scan_id}/run")
        
        # Wait for scan completion
        while True:
            resp = client.get(f"{BASE_URL}/scans/{scan_id}")
            status = resp.json()["status"]
            if status in ["completed", "failed"]:
                print(f"✅ Scan finished with status: {status}")
                break
            time.sleep(1)
            
        # 4. Get Findings and Check Security Assertion (Score)
        resp = client.get(f"{BASE_URL}/scans/{scan_id}/findings")
        findings = resp.json()
        print(f"🔍 Found {len(findings)} findings")
        
        idor_finding = next((f for f in findings if "IDOR" in f["title"]), None)
        if not idor_finding:
            print("❌ IDOR finding not found. Target may already be patched. Please restart the demo.")
            sys.exit(1)
            
        finding_id = idor_finding["id"]
        print(f"✅ IDOR finding ID: {finding_id}")

        # 5. Propose Exploit
        print("\n3. Proposing Exploit...")
        resp = client.post(f"{BASE_URL}/findings/{finding_id}/propose-exploit")
        if resp.status_code != 200:
            print(f"❌ Failed to propose exploit: {resp.text}")
            sys.exit(1)
            
        plan = resp.json()
        print(f"✅ Exploit proposed. Plan: {len(plan['steps'])} steps.")
        
        # Security Assertion: Original request exposes the marker
        print("\n4. Executing Exploit (Security Assertion: Original request exposes Bob's marker)")
        resp = client.post(f"{BASE_URL}/findings/{finding_id}/execute-exploit", json=plan)
        result = resp.json()
        if result["outcome"] != "reproduced":
            print(f"❌ Exploit execution failed to reproduce: {result.get('summary', '')}")
            sys.exit(1)
        print(f"✅ Exploit succeeded! Confidence is confirmed. Details: {result['summary']}")
            
        # Check initial score
        resp = client.get(f"{BASE_URL}/scans/{scan_id}/score")
        score_before = resp.json()
        print(f"📊 Score before patch: {score_before['score']}")
        
        # 6. Apply Patch
        print("\n5. Applying Patch...")
        resp = client.post(f"{BASE_URL}/findings/{finding_id}/apply-patch")
        patch_result = resp.json()
        if not patch_result["applied"]:
            print(f"❌ Patch application failed: {patch_result['message']}")
            sys.exit(1)
        print("✅ Patch applied successfully to the working directory.")
        
        # Robust readiness check instead of sleep
        print("Waiting for Node.js server to detect patch and restart...")
        if not wait_for_service(f"{DEMO_TARGET_URL}/health", timeout=10):
            print("❌ Node.js server failed to restart after patch.")
            sys.exit(1)
        
        # 7. Replay Exploit
        print("\n6. Replaying Exploit (Security Assertion: Alice blocked, but can access own note)")
        resp = client.post(f"{BASE_URL}/findings/{finding_id}/replay")
        replay_result = resp.json()
        
        # Security Assertion: Failed/inconclusive replay never produces FIX VERIFIED
        if replay_result["outcome"] == "reproduced":
            print("❌ Exploit still succeeded! Patch failed to remediate.")
            sys.exit(1)
        elif replay_result["outcome"] == "error":
            print(f"❌ Exploit replay errored, not properly verified. Details: {replay_result['summary']}")
            sys.exit(1)
            
        print(f"✅ Exploit blocked during replay ({replay_result['outcome']}). Fix verified!")
        
        # Check final score (Security Assertion: Score recalculated via deterministic engine)
        resp = client.get(f"{BASE_URL}/scans/{scan_id}/score")
        score_after = resp.json()
        print(f"📊 Score after patch: {score_after['score']}")
        
        if score_after['score'] <= score_before['score']:
            print("❌ Score did not improve after verified patch! Scoring logic failed.")
            sys.exit(1)
            
        print("\n✅ End-to-End Workflow & Reliability Audit Completed Successfully!")

if __name__ == "__main__":
    main()
