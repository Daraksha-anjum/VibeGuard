import httpx
import time
import sys

BASE_URL = "http://localhost:8000/api"

def main():
    print("🚀 Starting End-to-End Phase D Test...")
    with httpx.Client() as client:
        # 1. Create Scan
        print("\n1. Creating Scan...")
        resp = client.post(f"{BASE_URL}/scans", json={
            "target_url": "http://localhost:5001",
            "repo_ref": "d:/VibeGuard/demo-target/working",
            "demo_mode": True
        })
        scan = resp.json()
        scan_id = scan["id"]
        print(f"✅ Scan created with ID: {scan_id}")

        # 2. Run Scan
        print("\n2. Running Scan...")
        client.post(f"{BASE_URL}/scans/{scan_id}/run")
        
        # Wait for scan completion
        print("Waiting for scan to complete...")
        while True:
            resp = client.get(f"{BASE_URL}/scans/{scan_id}")
            status = resp.json()["status"]
            if status in ["completed", "failed"]:
                print(f"✅ Scan finished with status: {status}")
                break
            time.sleep(1)
            
        # 3. Get Findings
        resp = client.get(f"{BASE_URL}/scans/{scan_id}/findings")
        findings = resp.json()
        print(f"🔍 Found {len(findings)} findings")
        
        idor_finding = next((f for f in findings if "IDOR" in f["title"]), None)
        if not idor_finding:
            print("❌ IDOR finding not found!")
            sys.exit(1)
            
        finding_id = idor_finding["id"]
        print(f"✅ IDOR finding ID: {finding_id}")

        # 4. Propose Exploit
        print("\n3. Proposing Exploit...")
        resp = client.post(f"{BASE_URL}/findings/{finding_id}/propose-exploit")
        if resp.status_code != 200:
            print(f"❌ Failed to propose exploit: {resp.text}")
            sys.exit(1)
            
        plan = resp.json()
        print(f"✅ Exploit proposed. Plan: {len(plan['steps'])} steps.")
        
        # 5. Execute Exploit
        print("\n4. Executing Exploit...")
        resp = client.post(f"{BASE_URL}/findings/{finding_id}/execute-exploit", json=plan)
        result = resp.json()
        if result["outcome"] != "reproduced":
            print(f"❌ Exploit execution failed: {result['summary']}")
        else:
            print(f"✅ Exploit succeeded! Confidence is now confirmed.")
            
        # 6. Check Score Before Patch
        resp = client.get(f"{BASE_URL}/scans/{scan_id}/score")
        score_before = resp.json()
        print(f"📊 Score before patch: {score_before['score']}")
        
        # 7. Apply Patch
        print("\n5. Applying Patch...")
        resp = client.post(f"{BASE_URL}/findings/{finding_id}/apply-patch")
        patch_result = resp.json()
        if not patch_result["applied"]:
            print(f"❌ Patch application failed: {patch_result['message']}")
            sys.exit(1)
        print("✅ Patch applied successfully.")
        
        print("Waiting 2 seconds for Node.js server to restart...")
        time.sleep(2)
        
        # 8. Replay Exploit
        print("\n6. Replaying Exploit...")
        resp = client.post(f"{BASE_URL}/findings/{finding_id}/replay")
        replay_result = resp.json()
        if replay_result["outcome"] == "reproduced":
            print("❌ Exploit still succeeded! Patch failed to remediate.")
            sys.exit(1)
        print(f"✅ Exploit failed during replay ({replay_result['outcome']}). Fix verified!")
        
        # 9. Check Score After Patch
        resp = client.get(f"{BASE_URL}/scans/{scan_id}/score")
        score_after = resp.json()
        print(f"📊 Score after patch: {score_after['score']}")
        
        print("\n✅ End-to-End Workflow Completed Successfully!")

if __name__ == "__main__":
    main()
