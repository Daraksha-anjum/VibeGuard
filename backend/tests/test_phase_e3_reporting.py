import pytest
import json
from fastapi.testclient import TestClient
from sqlmodel import Session, SQLModel

from app.main import app
from app.db import engine, init_db
from app.models import Scan, Finding
from app.core.redaction import Redactor



def test_evidence_redaction():
    # Test our redaction logic handles passwords and tokens
    raw_evidence = '{"auth": "Bearer secret_token_12345", "password": "mypassword!"}'
    redacted = Redactor.redact_text(raw_evidence)
    
    assert "secret_token_12345" not in redacted
    assert "mypassword!" not in redacted
    assert "[REDACTED" in redacted
    
    # Test arbitrary text
    text = "The user logged in with password: supersecret and token eyJhb.eyJ.123"
    redacted_text = Redactor.redact_text(text)
    assert "supersecret" not in redacted_text
    assert "eyJhb.eyJ.123" not in redacted_text

def test_report_generation_json(client, session):
    # Create a mixed scan
    scan = Scan(
        target_url="https://example.com",
        repo_ref="local_repo",
        status="completed",
        ownership_verified=True,
        demo_mode=False,
        config_json='{"tool_coverage": {"headers": {"status": "completed"}, "semgrep": {"status": "failed"}}}'
    )
    session.add(scan)
    session.commit()
    session.refresh(scan)

    # Create mixed findings
    f1 = Finding(
        scan_id=scan.id,
        scanner="semgrep",
        rule_id="SQLI",
        title="SQL Injection",
        category="Injection",
        severity="critical",
        confidence="confirmed",
        location="app.py:10",
        evidence_json='{"code": "SELECT * FROM users"}',
        status="open"
    )
    f2 = Finding(
        scan_id=scan.id,
        scanner="headers",
        rule_id="CSP",
        title="Missing CSP",
        category="Headers",
        severity="medium",
        confidence="likely",
        location="HTTP Response",
        evidence_json='{"headers": "Missing"}',
        status="open"
    )
    f3 = Finding(
        scan_id=scan.id,
        scanner="replayer",
        rule_id="IDOR-VERIFIED",
        title="IDOR Exploit",
        category="Auth",
        severity="high",
        confidence="confirmed",
        location="/api/users",
        evidence_json='{"password": "secret_password"}',
        status="fixed"
    )
    session.add(f1)
    session.add(f2)
    session.add(f3)
    session.commit()
    
    from app.models import ExploitRun
    run = ExploitRun(
        finding_id=f3.id,
        outcome="reproduced",
        run_type="initial"
    )
    session.add(run)
    session.commit()

    # Get JSON report
    resp = client.get(f"/api/reports/{scan.id}?format=json")
    assert resp.status_code == 200
    
    report = resp.json()
    assert report["metadata"]["scan_id"] == scan.id
    assert report["metadata"]["target_url"] == "https://example.com"
    
    # Score logic
    assert "score" in report["summary"]
    # 100 - (25*1) - (5*0.5) - (0 for fixed) = 100 - 25 - 2.5 = 72.5 -> rounded to 72 or 73
    assert 70 <= report["summary"]["score"] <= 75
    
    # Check groupings
    findings = report["findings"]
    assert len(findings["static_findings"]) == 1
    assert len(findings["observed_weaknesses"]) == 1
    assert len(findings["verified_fixes"]) == 1
    assert len(findings["reproduced_exploits"]) == 0

    # Redaction verification in report
    fixed_finding = findings["verified_fixes"][0]
    ev = fixed_finding["evidence"]
    # Since it was parsed to json, we check the dict
    ev_str = json.dumps(ev)
    assert "secret_password" not in ev_str
    
    # Tool coverage included
    assert "semgrep" in report["tool_coverage"]
    assert report["tool_coverage"]["semgrep"]["status"] == "failed"
    
    # 404 test
    resp_404 = client.get("/api/reports/99999")
    assert resp_404.status_code == 404

def test_report_generation_html(client, session):
    scan = Scan(
        target_url="https://test.com",
        status="completed",
        ownership_verified=True,
        demo_mode=True,
        config_json='{}'
    )
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    resp = client.get(f"/api/reports/{scan.id}?format=html")
    assert resp.status_code == 200
    assert "text/html" in resp.headers["content-type"]
    
    html = resp.text
    assert "VibeGuard Security Report" in html
    assert "https://test.com" in html
    assert "Important Limitations" in html

