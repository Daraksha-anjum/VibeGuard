import json
import httpx
from pathlib import Path
from typing import List, Dict, Any

from app.models import Finding
from app.scanners.base import BaseScanner

class HeaderScanner(BaseScanner):
    name = "headers"

    async def scan(self, scan_id: int, target_url: str, repo_dir: Path | None = None) -> List[Finding]:
        findings: List[Finding] = []

        try:
            async with httpx.AsyncClient(timeout=4.0, follow_redirects=True) as client:
                resp = await client.get(target_url)
                headers = {k.lower(): v for k, v in resp.headers.items()}
        except Exception as e:
            return findings

        # 1. Missing Content-Security-Policy
        if "content-security-policy" not in headers:
            evidence = {
                "checked_header": "Content-Security-Policy",
                "observed_headers": dict(resp.headers),
                "recommendation": "Set a robust Content-Security-Policy to restrict unauthorized script execution and prevent XSS."
            }
            findings.append(Finding(
                scan_id=scan_id,
                scanner=self.name,
                rule_id="HDR-MISSING-CSP",
                title="Missing Content-Security-Policy (CSP) Header",
                category="Security Headers",
                severity="medium",
                confidence="confirmed",  # Confirmed because header absence is directly observed in HTTP response
                location=f"HTTP Response ({target_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-1021: Improper Restriction of Rendered UI Layers or Frames"
            ))

        # 2. Missing X-Content-Type-Options
        if headers.get("x-content-type-options", "").lower() != "nosniff":
            evidence = {
                "checked_header": "X-Content-Type-Options",
                "observed_value": headers.get("x-content-type-options", "Missing"),
                "recommendation": "Add 'X-Content-Type-Options: nosniff' to prevent MIME-sniffing exploits."
            }
            findings.append(Finding(
                scan_id=scan_id,
                scanner=self.name,
                rule_id="HDR-NOSNIFF",
                title="Missing or Incomplete X-Content-Type-Options Header",
                category="Security Headers",
                severity="low",
                confidence="confirmed",
                location=f"HTTP Response ({target_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-16: Configuration Error"
            ))

        # 3. Missing X-Frame-Options or frame-ancestors
        if "x-frame-options" not in headers and "frame-ancestors" not in headers.get("content-security-policy", ""):
            evidence = {
                "checked_header": "X-Frame-Options",
                "observed_headers": dict(resp.headers),
                "recommendation": "Add 'X-Frame-Options: DENY' or 'SAMEORIGIN' to protect against Clickjacking attacks."
            }
            findings.append(Finding(
                scan_id=scan_id,
                scanner=self.name,
                rule_id="HDR-FRAME-OPTIONS",
                title="Missing X-Frame-Options (Clickjacking Protection)",
                category="Security Headers",
                severity="low",
                confidence="confirmed",
                location=f"HTTP Response ({target_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-1021: Clickjacking / Improper Framing"
            ))

        # 4. Overly Permissive CORS
        cors_origin = headers.get("access-control-allow-origin", "")
        if cors_origin == "*":
            evidence = {
                "checked_header": "Access-Control-Allow-Origin",
                "observed_value": cors_origin,
                "recommendation": "Avoid wildcard CORS headers on endpoints handling authenticated or sensitive user data."
            }
            findings.append(Finding(
                scan_id=scan_id,
                scanner=self.name,
                rule_id="HDR-PERMISSIVE-CORS",
                title="Overly Permissive Cross-Origin Resource Sharing (CORS: *)",
                category="Access Control",
                severity="medium",
                confidence="confirmed",
                location=f"HTTP Response ({target_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-942: Permissive Cross-Domain Policy"
            ))

        return findings
