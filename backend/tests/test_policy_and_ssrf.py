import pytest
from app.core.ssrf import SSRFGuard
from app.core.policy import ExploitPolicyEngine, PolicyViolationError
from app.core.redaction import Redactor
from app.core.scoring import ScoringEngine
from app.models import Finding
from app.schemas import ExploitPlan, ExploitStep

def test_ssrf_blocks_cloud_metadata():
    safe, msg = SSRFGuard.is_safe_target("http://169.254.169.254/latest/meta-data/", allow_demo_target=False)
    assert not safe
    assert "metadata" in msg.lower() or "blocked" in msg.lower()

def test_ssrf_blocks_private_networks():
    safe_10, _ = SSRFGuard.is_safe_target("http://10.0.0.1/admin", allow_demo_target=False)
    assert not safe_10

    safe_192, _ = SSRFGuard.is_safe_target("http://192.168.1.50:8080", allow_demo_target=False)
    assert not safe_192

    safe_172, _ = SSRFGuard.is_safe_target("http://172.16.0.5", allow_demo_target=False)
    assert not safe_172

def test_ssrf_allowlists_local_demo_target():
    safe, msg = SSRFGuard.is_safe_target("http://localhost:5001/health", allow_demo_target=True)
    assert safe
    assert "Allowlisted" in msg

def test_policy_allows_get_and_head():
    plan = ExploitPlan(
        finding_id=1,
        target_url="http://localhost:5001",
        login_endpoint="/api/auth/login",
        resource_template="/api/notes/{id}",
        user_a={"username": "alice", "password": "password123"},
        user_b={"username": "bob", "password": "password123"},
        user_b_resource_id="2",
        steps=[
            ExploitStep(step_number=1, method="GET", endpoint="/api/notes/2", purpose="Read note")
        ]
    )
    is_valid, violations = ExploitPolicyEngine.validate_plan(plan)
    assert is_valid
    assert len(violations) == 0

def test_policy_allows_post_only_to_confirmed_login():
    # Login POST is allowed
    login_step = ExploitStep(
        step_number=1,
        method="POST",
        endpoint="/api/auth/login",
        purpose="Login as User A",
        body={"username": "alice", "password": "password123"},
        is_login=True
    )
    plan_valid = ExploitPlan(
        finding_id=1,
        target_url="http://localhost:5001",
        login_endpoint="/api/auth/login",
        resource_template="/api/notes/{id}",
        user_a={}, user_b={}, user_b_resource_id="2",
        steps=[login_step]
    )
    is_valid, violations = ExploitPolicyEngine.validate_plan(plan_valid)
    assert is_valid

    # Arbitrary POST to another endpoint is blocked
    arbitrary_post_step = ExploitStep(
        step_number=2,
        method="POST",
        endpoint="/api/notes",
        purpose="Create note",
        body={"title": "test"}
    )
    plan_invalid = ExploitPlan(
        finding_id=1,
        target_url="http://localhost:5001",
        login_endpoint="/api/auth/login",
        resource_template="/api/notes/{id}",
        user_a={}, user_b={}, user_b_resource_id="2",
        steps=[arbitrary_post_step]
    )
    is_valid, violations = ExploitPolicyEngine.validate_plan(plan_invalid)
    assert not is_valid
    assert any("Arbitrary POST" in v for v in violations)

def test_policy_blocks_destructive_methods():
    destructive_methods = ["DELETE", "PUT", "PATCH"]
    for m in destructive_methods:
        step = ExploitStep(
            step_number=1,
            method=m,
            endpoint="/api/notes/2",
            purpose=f"Attempt {m}"
        )
        plan = ExploitPlan(
            finding_id=1,
            target_url="http://localhost:5001",
            login_endpoint="/api/auth/login",
            resource_template="/api/notes/{id}",
            user_a={}, user_b={}, user_b_resource_id="2",
            steps=[step]
        )
        is_valid, violations = ExploitPolicyEngine.validate_plan(plan)
        assert not is_valid
        assert any("strictly blocked" in v for v in violations)

def test_policy_enforces_budget_limit():
    steps = [
        ExploitStep(step_number=i, method="GET", endpoint=f"/api/notes/{i}", purpose="Probe")
        for i in range(1, 65)  # 64 steps exceeds limit of 60
    ]
    plan = ExploitPlan(
        finding_id=1,
        target_url="http://localhost:5001",
        login_endpoint="/api/auth/login",
        resource_template="/api/notes/{id}",
        user_a={}, user_b={}, user_b_resource_id="2",
        steps=steps
    )
    is_valid, violations = ExploitPolicyEngine.validate_plan(plan)
    assert not is_valid
    assert any("budget exceeded" in v for v in violations)

def test_redactor_masks_tokens_and_emails():
    jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjEsInVzZXJuYW1lIjoiYWxpY2UifQ.4S_fakeSignatureHere12345"
    text = f"User logged in with token Bearer {jwt} and email alice@example.com"
    redacted = Redactor.redact_text(text)
    assert "alice@example.com" not in redacted
    assert "a***@example.com" in redacted
    assert "REDACTED_JWT" in redacted or "REDACTED_TOKEN" in redacted

def test_scoring_formula_deterministic():
    # 1 Confirmed Critical (25 * 1.0 = 25)
    # 1 Likely High (12 * 0.5 = 6)
    # 1 Fixed Medium (0 deduction)
    findings = [
        Finding(
            id=1, scan_id=1, scanner="routes", rule_id="IDOR",
            title="IDOR in Notes API", category="Authorization",
            severity="critical", confidence="confirmed",
            location="GET /api/notes/:id", status="open"
        ),
        Finding(
            id=2, scan_id=1, scanner="dependencies", rule_id="CVE-2021-44906",
            title="Vulnerable Minimist Library", category="Dependencies",
            severity="high", confidence="likely",
            location="package.json", status="open"
        ),
        Finding(
            id=3, scan_id=1, scanner="headers", rule_id="MISSING_CSP",
            title="Missing CSP Header", category="Headers",
            severity="medium", confidence="confirmed",
            location="HTTP Response", status="fixed"
        )
    ]
    score_res = ScoringEngine.calculate_score(findings)
    # Expected score: 100 - 25 - 6 = 69
    assert score_res.score == 69
    assert score_res.counts_by_confidence["confirmed"] == 1
    assert score_res.counts_by_confidence["likely"] == 1
    assert score_res.counts_by_confidence["fixed"] == 1
