import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session
import json

from app.models import Scan, Finding, ExploitRun
from app.core.scoring import ScoringEngine

def test_missing_security_headers_not_labeled_exploit(client, session):
    scan = Scan(target_url="http://test.com", demo_mode=True, config_json='{}')
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    f = Finding(
        scan_id=scan.id,
        scanner="headers",
        rule_id="CSP",
        title="Missing CSP",
        category="Headers",
        severity="medium",
        confidence="confirmed",
        location="Response",
        status="open"
    )
    session.add(f)
    session.commit()
    
    resp = client.get(f"/api/scans/{scan.id}/findings")
    assert resp.status_code == 200
    findings = resp.json()
    assert findings[0]["confidence"] == "confirmed"
    assert findings[0]["is_exploit_proven"] == False

def test_reproduced_exploit_labeled_correctly(client, session):
    scan = Scan(target_url="http://test.com", demo_mode=True, config_json='{}')
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    f = Finding(
        scan_id=scan.id,
        scanner="routes",
        rule_id="IDOR",
        title="IDOR Candidate",
        category="Auth",
        severity="high",
        confidence="confirmed",
        location="Route",
        status="open"
    )
    session.add(f)
    session.commit()
    session.refresh(f)
    
    run = ExploitRun(
        finding_id=f.id,
        outcome="reproduced",
        run_type="initial"
    )
    session.add(run)
    session.commit()
    
    resp = client.get(f"/api/scans/{scan.id}/findings")
    findings = resp.json()
    assert findings[0]["is_exploit_proven"] == True

def test_skipped_semgrep_not_counted_in_score(client, session):
    config = {
        "tool_coverage": {
            "headers": {"status": "completed"},
            "semgrep": {"status": "skipped"}
        }
    }
    scan = Scan(target_url="http://test.com", demo_mode=True, config_json=json.dumps(config))
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    resp = client.get(f"/api/scans/{scan.id}/score")
    data = resp.json()
    assert data["checks_total"] == 2
    assert data["checks_run"] == 1

def test_missing_telemetry_does_not_default_to_14(client, session):
    scan = Scan(target_url="http://test.com", demo_mode=True, config_json='{}')
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    resp = client.get(f"/api/scans/{scan.id}/score")
    data = resp.json()
    assert data["checks_total"] == 0
    assert data["checks_run"] == 0

def test_score_and_report_endpoints_agree(client, session):
    config = {
        "tool_coverage": {
            "headers": {"status": "completed"},
            "secrets": {"status": "failed"},
            "semgrep": {"status": "skipped"}
        }
    }
    scan = Scan(target_url="http://test.com", demo_mode=True, config_json=json.dumps(config))
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    score_resp = client.get(f"/api/scans/{scan.id}/score").json()
    report_resp = client.get(f"/api/reports/{scan.id}?format=json").json()
    
    assert score_resp["checks_total"] == 3
    assert score_resp["checks_run"] == 1
    
    assert report_resp["summary"]["checks_total"] == 3
    assert report_resp["summary"]["checks_run"] == 1
