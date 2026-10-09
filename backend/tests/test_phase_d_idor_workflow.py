import pytest
import json
from pathlib import Path
from sqlmodel import Session, select

from app.models import Finding, Scan, ExploitRun, Patch
from app.schemas import ExploitPlan, ExploitStep
from app.core.exploit_planner import ExploitPlanner
from app.core.exploit_runner import ExploitRunner
from app.core.patcher import Patcher
from app.core.scoring import ScoringEngine
from app.config import settings
from app.db import engine

def create_mock_idor_finding(scan_id: int = 1) -> Finding:
    return Finding(
        id=1,
        scan_id=scan_id,
        scanner="routes",
        rule_id="ROUTE-IDOR-CANDIDATE",
        title="Potential IDOR / Missing Authorization on Note Retrieval",
        category="Authorization",
        severity="critical",
        confidence="likely",  # Starts as LIKELY until actively proved
        location="/api/notes/{id}",
        evidence_json=json.dumps({"endpoint_candidate": "/api/notes/{id}"}),
        status="open"
    )

def test_exploit_planner_generates_bounded_plan():
    finding = create_mock_idor_finding()
    plan = ExploitPlanner.create_plan(finding, "http://localhost:5001")

    assert isinstance(plan, ExploitPlan)
    assert plan.policy_passed is True
    assert len(plan.steps) == 3
    assert plan.steps[0].method == "POST"
    assert plan.steps[0].endpoint == "/api/auth/login"
    assert plan.steps[1].method == "GET"
    assert plan.steps[1].endpoint == "/api/notes/2"
    assert plan.steps[2].method == "GET"
    assert plan.steps[2].endpoint == "/api/notes/1"
    assert plan.expected_marker == "BOB_SECRET_NOTE_NEXORA_2026"

def test_patch_application_modifies_only_working_directory():
    # 1. Ensure baseline file is pristine
    vulnerable_server_js = settings.DEMO_VULNERABLE_DIR / "server.js"
    vulnerable_content_before = vulnerable_server_js.read_text(encoding="utf-8")
    assert "if (note.owner_id !== userSession.userId)" not in vulnerable_content_before

    # 2. Reset working directory from vulnerable
    import sys
    sys.path.insert(0, str(settings.DEMO_VULNERABLE_DIR.parent.parent))
    from scripts.reset_demo import reset_demo
    reset_demo()

    working_server_js = settings.DEMO_WORKING_DIR / "server.js"
    assert "if (note.owner_id !== userSession.userId)" not in working_server_js.read_text(encoding="utf-8")

    # 3. Apply patch
    finding = create_mock_idor_finding()
    success, msg, patch_rec = Patcher.apply_patch(finding)
    assert success is True
    assert patch_rec is not None
    assert patch_rec.applied is True

    # 4. Confirm working directory has the patch
    working_content_after = working_server_js.read_text(encoding="utf-8")
    assert "if (note.owner_id !== userSession.userId)" in working_content_after
    assert "403" in working_content_after

    # 5. CRITICAL: Confirm canonical baseline was NEVER modified
    vulnerable_content_after = vulnerable_server_js.read_text(encoding="utf-8")
    assert vulnerable_content_after == vulnerable_content_before
    assert "if (note.owner_id !== userSession.userId)" not in vulnerable_content_after

    # Clean up reset
    reset_demo()

def test_score_recalculation_on_remediation():
    finding = create_mock_idor_finding()
    
    # 1. Score before fix (IDOR is open critical likely -> 12 point deduction)
    findings_before = [finding]
    score_before = ScoringEngine.calculate_score(findings_before)
    assert score_before.score == 88
    assert score_before.counts_by_confidence["likely"] == 1
    assert score_before.counts_by_confidence["fixed"] == 0

    # 2. Score after fix verified (IDOR is fixed -> 0 deduction)
    finding.status = "fixed"
    findings_after = [finding]
    score_after = ScoringEngine.calculate_score(findings_after)
    assert score_after.score == 100
    assert score_after.counts_by_confidence["fixed"] == 1

@pytest.mark.asyncio
async def test_exploit_failure_when_target_offline_does_not_confirm():
    # Attempt exploit against non-existent port (offline target)
    finding = create_mock_idor_finding()
    plan = ExploitPlanner.create_plan(finding, "http://localhost:59999")

    result = await ExploitRunner.execute_plan(plan, run_type="initial")
    assert result.outcome == "error"
    assert "Connection Error" in result.requests_log[0].redacted_response_body or "failed" in result.summary.lower()
    
    # Assert finding confidence did NOT become confirmed
    assert finding.confidence == "likely"
