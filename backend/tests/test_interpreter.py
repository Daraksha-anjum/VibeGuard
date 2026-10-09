import pytest
import json
from unittest.mock import patch, MagicMock

from app.models import Finding
from app.ai.interpreter import PlainEnglishInterpreter, FindingExplanation

def create_sample_finding(rule_id: str, title: str, category: str, location: str, snippet: str = "sample_code()") -> Finding:
    return Finding(
        id=1,
        scan_id=10,
        scanner="test_scanner",
        rule_id=rule_id,
        title=title,
        category=category,
        severity="high",
        confidence="likely",
        location=location,
        evidence_json=json.dumps({"snippet": snippet, "line_start": 10}),
        status="open"
    )

def test_deterministic_explanation_idor():
    f = create_sample_finding("ROUTE-IDOR-CANDIDATE", "IDOR on /api/notes/:id", "Authorization", "server.js:140")
    exp = PlainEnglishInterpreter.generate_deterministic_explanation(f)

    assert isinstance(exp, FindingExplanation)
    assert "changing the ID" in exp.plain_summary or "private records" in exp.plain_summary
    assert "owner_id" in exp.recommended_fix or "403" in exp.recommended_fix
    assert not exp.is_ai_enriched

def test_deterministic_explanation_secrets():
    f_jwt = create_sample_finding("SEC-JWT-SECRET", "Hardcoded JWT Secret", "Hardcoded Secrets", "server.js:13")
    exp_jwt = PlainEnglishInterpreter.generate_deterministic_explanation(f_jwt)
    assert "secret key" in exp_jwt.plain_summary.lower()
    assert ".env" in exp_jwt.recommended_fix

    f_aws = create_sample_finding("SEC-AWS-KEY", "Hardcoded AWS Key", "Hardcoded Secrets", "config.py:5")
    exp_aws = PlainEnglishInterpreter.generate_deterministic_explanation(f_aws)
    assert "AWS" in exp_aws.plain_summary
    assert "IAM" in exp_aws.recommended_fix

def test_deterministic_explanation_headers():
    f_csp = create_sample_finding("HDR-MISSING-CSP", "Missing CSP", "Security Headers", "HTTP Response")
    exp_csp = PlainEnglishInterpreter.generate_deterministic_explanation(f_csp)
    assert "Content-Security-Policy" in exp_csp.plain_summary or "scripts" in exp_csp.plain_summary
    assert "default-src" in exp_csp.recommended_fix

def test_deterministic_explanation_dependencies():
    f_dep = create_sample_finding("DEP-CVE-2021-44906", "Vulnerable Minimist", "Vulnerable Dependencies", "package.json")
    f_dep.evidence_json = json.dumps({"package": "minimist", "installed_version": "1.2.5", "advisory_id": "GHSA-xvch-5gv4-984h"})
    exp_dep = PlainEnglishInterpreter.generate_deterministic_explanation(f_dep)
    assert "outdated" in exp_dep.plain_summary.lower() or "package" in exp_dep.plain_summary.lower()
    assert "Upgrade the package" in exp_dep.recommended_fix

def test_missing_evidence_handled_gracefully():
    # Finding with empty evidence
    f = Finding(
        id=2, scan_id=10, scanner="secrets", rule_id="SEC-GENERIC-API-KEY",
        title="Generic Secret", category="Hardcoded Secrets",
        severity="medium", confidence="likely", location="unknown",
        evidence_json="", status="open"
    )
    exp = PlainEnglishInterpreter.generate_deterministic_explanation(f)
    assert isinstance(exp, FindingExplanation)
    assert len(exp.plain_summary) > 10

@pytest.mark.asyncio
async def test_gemini_unavailable_falls_back_to_deterministic():
    f = create_sample_finding("ROUTE-IDOR-CANDIDATE", "IDOR on /api/notes/:id", "Authorization", "server.js:140")
    # With no API key, explain() must return the deterministic baseline cleanly
    exp = await PlainEnglishInterpreter.explain(f, use_gemini=False)
    assert isinstance(exp, FindingExplanation)
    assert not exp.is_ai_enriched
    assert "ID" in exp.plain_summary or "private records" in exp.plain_summary

@pytest.mark.asyncio
async def test_gemini_error_falls_back_to_deterministic():
    f = create_sample_finding("ROUTE-IDOR-CANDIDATE", "IDOR on /api/notes/:id", "Authorization", "server.js:140")
    with patch("app.config.settings.GEMINI_API_KEY", "fake_key_12345"), \
         patch("google.genai.Client", side_effect=Exception("API connection failure")):
        exp = await PlainEnglishInterpreter.explain(f, use_gemini=True)
        assert isinstance(exp, FindingExplanation)
        assert not exp.is_ai_enriched  # Confirms fallback
