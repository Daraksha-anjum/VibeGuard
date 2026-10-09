import httpx
import time
import json

def run_test():
    with httpx.Client(timeout=10.0) as client:
        # 1. Create a scan
        create_res = client.post('http://localhost:8000/api/scans', json={'target_url': 'http://localhost:5001', 'demo_mode': True})
        scan_data = create_res.json()
        scan_id = scan_data['id']
        print(f"Created Scan ID: {scan_id}")

        # 2. Trigger Scan Run
        run_res = client.post(f"http://localhost:8000/api/scans/{scan_id}/run")
        print(f"Triggered Run Status: {run_res.status_code}")

        # 3. Wait for completion
        for _ in range(25):
            time.sleep(0.4)
            s_res = client.get(f"http://localhost:8000/api/scans/{scan_id}")
            status = s_res.json()['status']
            if status == 'completed':
                print(f"Scan {scan_id} Completed Successfully!")
                break

        # 4. Fetch Findings
        findings_res = client.get(f"http://localhost:8000/api/scans/{scan_id}/findings")
        findings = findings_res.json()
        print(f"\n--- Discovered Findings ({len(findings)} Total) ---")
        for f in findings:
            sev = f['severity'].upper()
            conf = f['confidence'].upper()
            print(f"• [{sev}] ({conf}) {f['title']}")
            print(f"  Location: {f['location']}")
            ev = json.loads(f['evidence_json'])
            if 'data_source' in ev:
                print(f"  Data Source: {ev['data_source']}")
            if 'snippet' in ev:
                print(f"  Snippet: {ev['snippet']}")

        # 5. Fetch Score
        score_res = client.get(f"http://localhost:8000/api/scans/{scan_id}/score")
        print("\n--- Deterministic Score Snapshot ---")
        print(json.dumps(score_res.json(), indent=2))

if __name__ == "__main__":
    run_test()
