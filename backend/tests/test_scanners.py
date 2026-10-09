import pytest
import json
from pathlib import Path

from app.scanners.secrets import SecretScanner, shannon_entropy, is_placeholder
from app.scanners.dependencies import DependencyScanner
from app.scanners.headers import HeaderScanner
from app.scanners.routes_static import RouteStaticScanner
from app.config import settings

@pytest.mark.asyncio
async def test_secret_scanner_positives():
    scanner = SecretScanner()
    sample_code = """
    const AWS_KEY = "AKIAI44QH8DHB97XZLQA";
    const GOOGLE_KEY = "AIzaSyD9V7kX4pQ1m8L3rT6wB2nE0uY5z8aP999";
    const STRIPE_KEY = "sk_live_51Mz9876543210123456789012345";
    """
    findings = scanner.scan_text(sample_code, "test_file.js", scan_id=1)
    assert len(findings) >= 2
    rule_ids = [f.rule_id for f in findings]
    assert any(r in rule_ids for r in ["SEC-AWS-KEY", "SEC-GOOGLE-KEY", "SEC-STRIPE-KEY"])

def test_secret_scanner_placeholder_filtering():
    assert is_placeholder("YOUR_API_KEY_HERE")
    assert is_placeholder("insert_key_here")
    assert is_placeholder("000000000000")
    assert is_placeholder("replace_me_key")

def test_shannon_entropy_calculation():
    # Low entropy (repetitive)
    low_ent = shannon_entropy("aaaaaaaaaaaaaaaa")
    assert low_ent == 0.0

    # High entropy (random alphanumeric)
    high_ent = shannon_entropy("9f8b2c1a8e7d4f3b0c5a6e")
    assert high_ent > 3.0

@pytest.mark.asyncio
async def test_dependency_scanner_offline_fallback():
    scanner = DependencyScanner()
    repo_dir = settings.DEMO_VULNERABLE_DIR
    findings = await scanner.scan(scan_id=1, target_url="http://localhost:5001", repo_dir=repo_dir)

    assert len(findings) >= 1
    pkg_titles = [f.title for f in findings]
    assert any("minimist" in t or "jsonwebtoken" in t for t in pkg_titles)
    # Check evidence structure
    ev = json.loads(findings[0].evidence_json)
    assert "package" in ev
    assert "data_source" in ev

@pytest.mark.asyncio
async def test_route_static_scanner_detects_demo_idor():
    scanner = RouteStaticScanner()
    repo_dir = settings.DEMO_VULNERABLE_DIR
    findings = await scanner.scan(scan_id=1, target_url="http://localhost:5001", repo_dir=repo_dir)

    assert len(findings) >= 1
    idor_finding = next((f for f in findings if f.rule_id == "ROUTE-IDOR-CANDIDATE"), None)
    assert idor_finding is not None
    assert idor_finding.severity == "critical"
    assert idor_finding.confidence == "likely"
    ev = json.loads(idor_finding.evidence_json)
    assert "/api/notes/{id}" in ev["endpoint_candidate"]
