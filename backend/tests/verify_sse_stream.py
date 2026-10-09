import httpx
import threading
import time
import json

events_received = []

def listen_sse(scan_id, stop_event):
    url = f"http://localhost:8000/api/scans/{scan_id}/stream"
    current_event = None
    try:
        with httpx.stream("GET", url, timeout=10.0) as response:
            for line in response.iter_lines():
                if stop_event.is_set():
                    break
                line = line.strip()
                if not line:
                    continue
                if line.startswith("event:"):
                    current_event = line.replace("event:", "").strip()
                elif line.startswith("data:"):
                    data_str = line.replace("data:", "").strip()
                    try:
                        data_json = json.loads(data_str)
                    except:
                        data_json = data_str
                    events_received.append((current_event or "message", data_json))
                    if current_event == "scan_complete":
                        break
    except Exception as e:
        events_received.append(("error", str(e)))

def test_sse():
    with httpx.Client(timeout=10.0) as client:
        # Create new scan
        res = client.post("http://localhost:8000/api/scans", json={"target_url": "http://localhost:5001", "demo_mode": True})
        scan_id = res.json()["id"]

        stop_event = threading.Event()
        # Start SSE listener in thread
        listener_thread = threading.Thread(target=listen_sse, args=(scan_id, stop_event), daemon=True)
        listener_thread.start()
        time.sleep(0.6)

        # Trigger Scan
        client.post(f"http://localhost:8000/api/scans/{scan_id}/run")

        # Wait for scan to complete and stream all events
        listener_thread.join(timeout=6.0)
        stop_event.set()

        print(f"SSE Received {len(events_received)} events for Scan {scan_id}:")
        event_types = set()
        for ev, data in events_received:
            event_types.add(ev)
            print(f"  • Event: {ev} -> {str(data)[:90]}...")

        assert "scanner_started" in event_types
        assert "finding_found" in event_types
        assert "score_update" in event_types
        assert "scan_complete" in event_types
        print("\nAll SSE Scan Milestones Successfully Verified!")

if __name__ == "__main__":
    test_sse()
