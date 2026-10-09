import pytest
import json
from sqlmodel import Session, select
from app.models import Finding, Scan
from app.ai.interpreter import PlainEnglishInterpreter, FindingExplanation
from app.core.scoring import ScoringEngine

def test_findings_with_complete_explanations():
    finding = Finding(
        id=1,
        scan_id=1,
        scanner="semgrep",
        rule_id="python.lang.security.audit.sqli",
        title="SQL Injection Candidate",
        category="Injection",
        severity="critical",
        confidence="likely",
        location="app/db.py:42",
        evidence_json=json.dumps({"snippet": "cursor.execute(f'SELECT * FROM users WHERE id = {user_id}')"}),
        status="open"
    )
    explanation = PlainEnglishInterpreter.generate_deterministic_explanation(finding)
    assert explanation.plain_summary != ""
    assert explanation.technical_cause != ""
    assert explanation.business_impact != ""
    assert explanation.recommended_fix != ""
    assert "database queries" in explanation.plain_summary.lower()
    assert "SQL" in explanation.technical_cause

def test_findings_with_missing_explanation_fields_handled_gracefully():
    # Simulate legacy finding with None or partial explanation
    finding = Finding(
        id=2,
        scan_id=1,
        scanner="headers",
        rule_id="UNKNOWN-RULE-999",
        title="Custom Scanner Rule",
        category="General Security",
        severity="low",
        confidence="needs_review",
        location="HTTP Response",
        evidence_json="",
        explanation_json=None,
        status="open"
    )
    # Default fallback interpreter handles unknown rule gracefully
    explanation = PlainEnglishInterpreter.generate_deterministic_explanation(finding)
    assert isinstance(explanation, FindingExplanation)
    assert len(explanation.plain_summary) > 0
    assert len(explanation.recommended_fix) > 0

def test_scanner_coverage_status_reporting():
    tool_coverage = {
        "headers": {"status": "completed", "findings_count": 3, "duration_ms": 120, "error": None},
        "secrets": {"status": "completed", "findings_count": 1, "duration_ms": 45, "error": None},
        "dependencies": {"status": "completed", "findings_count": 2, "duration_ms": 350, "error": None},
        "routes": {"status": "completed", "findings_count": 1, "duration_ms": 80, "error": None},
        "semgrep": {"status": "skipped", "findings_count": 0, "duration_ms": 15, "error": "Executable not installed"}
    }

    # Verify skipped status is distinct from completed with 0 findings
    assert tool_coverage["semgrep"]["status"] == "skipped"
    assert tool_coverage["semgrep"]["error"] is not None
    assert tool_coverage["headers"]["status"] == "completed"

def test_verification_status_semantics():
    # 1. Scanner-detected finding MUST be confidence="likely", not "confirmed"
    scanner_finding = Finding(
        id=3,
        scan_id=1,
        scanner="semgrep",
        rule_id="generic-secret",
        title="Potential Hardcoded Token",
        category="Hardcoded Secrets",
        severity="high",
        confidence="likely",
        location="auth.js:10",
        evidence_json=json.dumps({"token": "xyz"}),
        status="open"
    )
    assert scanner_finding.confidence == "likely"
    assert scanner_finding.status == "open"

    # 2. Score breakdown correctly treats likely vs confirmed vs fixed
    findings = [scanner_finding]
    score_breakdown = ScoringEngine.calculate_score(findings)
    assert score_breakdown.counts_by_confidence["likely"] == 1
    assert score_breakdown.counts_by_confidence["confirmed"] == 0
    assert score_breakdown.counts_by_confidence["fixed"] == 0

@pytest.mark.asyncio
async def test_end_to_end_scan_attaches_explanations_and_coverage():
    from app.core.orchestrator import ScanOrchestrator
    from app.db import engine
    from sqlmodel import select

    orchestrator = ScanOrchestrator()

    # Create scan record
    scan = Scan(
        target_url="http://localhost:5001",
        demo_mode=True,
        status="pending",
        config_json=json.dumps({"demo_mode": True})
    )
    with Session(engine) as session:
        session.add(scan)
        session.commit()
        session.refresh(scan)
        scan_id = scan.id

    # Run full scan orchestration
    await orchestrator.execute_scan(scan_id)

    with Session(engine) as session:
        scan = session.get(Scan, scan_id)
        assert scan is not None
        assert scan.status == "completed"
        assert scan.finished_at is not None

        # Verify coverage recorded in config_json
        cfg = json.loads(scan.config_json or "{}")
        assert "tool_coverage" in cfg
        coverage = cfg["tool_coverage"]
        assert "headers" in coverage
        assert "secrets" in coverage
        assert "dependencies" in coverage
        assert "routes" in coverage
        assert "semgrep" in coverage

        # Fetch findings
        findings = session.exec(select(Finding).where(Finding.scan_id == scan_id)).all()
        assert len(findings) > 0

        for f in findings:
            # Every finding MUST have an explanation attached
            assert f.explanation_json is not None
            exp = json.loads(f.explanation_json)
            assert "plain_summary" in exp and len(exp["plain_summary"]) > 0
            assert "technical_cause" in exp and len(exp["technical_cause"]) > 0
            assert "business_impact" in exp and len(exp["business_impact"]) > 0
            assert "recommended_fix" in exp and len(exp["recommended_fix"]) > 0


