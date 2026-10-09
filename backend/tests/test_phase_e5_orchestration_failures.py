import pytest
import json
from sqlmodel import Session, select
from fastapi.testclient import TestClient

from app.models import Scan, Finding
from app.core.orchestrator import ScanOrchestrator
from app.db import engine

def test_lazy_loading_after_session_closes(client, session):
    # Setup test scan
    scan = Scan(target_url="http://test.com", demo_mode=True, config_json='{}')
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    f = Finding(
        scan_id=scan.id,
        scanner="test",
        rule_id="test",
        title="test",
        category="test",
        severity="low",
        confidence="needs_review",
        location="test",
        status="open"
    )
    session.add(f)
    session.commit()
    session.refresh(f)
    finding_id = f.id

    # This calls get_scan_findings which queries and uses explicit relationships
    resp = client.get(f"/api/scans/{scan.id}/findings")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["id"] == finding_id
    assert data[0]["is_exploit_proven"] == False

def test_partial_scanner_failure_coverage(client, session):
    # Simulate partial failure coverage in config
    config = {
        "tool_coverage": {
            "headers": {"status": "completed"},
            "semgrep": {"status": "failed", "error": "Crash"},
            "routes": {"status": "completed"}
        }
    }
    scan = Scan(target_url="http://test.com", demo_mode=True, config_json=json.dumps(config))
    session.add(scan)
    session.commit()
    session.refresh(scan)
    scan_id = scan.id

    # Telemetry coverage API response
    score_resp = client.get(f"/api/scans/{scan_id}/score")
    assert score_resp.status_code == 200
    data = score_resp.json()
    
    # 3 total checks in tool_coverage, 2 completed
    assert data["checks_total"] == 3
    assert data["checks_run"] == 2

def test_missing_score_and_api_error_handling(client, session):
    # Force session to initialize to prevent SQLite in-memory engine from being garbage collected
    # or tables from disappearing
    session.exec(select(Scan)).all()
    
    # Test that requesting score for non-existent scan returns 404
    resp = client.get("/api/scans/999999/score")
    assert resp.status_code == 404
    assert resp.json() == {"detail": "Scan not found"}
    
    # Test finding API returns 404
    resp = client.get("/api/scans/999999/findings")
    assert resp.status_code == 404
    assert resp.json() == {"detail": "Scan not found"}
