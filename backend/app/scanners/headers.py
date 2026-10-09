import json
from pathlib import Path
from typing import List, Dict, Any

from app.models import Finding
from app.scanners.base import BaseScanner
from app.core.safe_http import SafeHTTPClient

class HeaderScanner(BaseScanner):
    name = "headers"

    async def scan(self, scan_id: int, target_url: str, repo_dir: Path | None = None) -> List[Finding]:
        findings: List[Finding] = []

        if not target_url:
            return findings

        # Create safe HTTP client (only allow demo target if scanning the demo target)
        client = SafeHTTPClient(allow_demo_target="localhost" in target_url or "127.0.0.1" in target_url)

        try:
            resp = await client.get(target_url)
            headers = resp.headers
            raw_headers = resp.raw_headers
        except Exception as e:
            # Cannot reach target or SSL error
            evidence = {"error": str(e)}
            findings.append(Finding(
                scan_id=scan_id,
                scanner=self.name,
                rule_id="NET-CONNECTION-FAILED",
                title="Target Unreachable or SSL/TLS Error",
                category="Network Security",
                severity="high",
                confidence="confirmed",
                location=f"HTTP Request ({target_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-295: Improper Certificate Validation" if "SSL" in str(e) else "CWE-400: Uncontrolled Resource Consumption"
            ))
            return findings

        final_url = resp.url

        # 0. Basic Posture
        if resp.status_code >= 500:
            evidence = {"status_code": resp.status_code, "headers": headers}
            findings.append(Finding(
                scan_id=scan_id,
                scanner=self.name,
                rule_id="NET-SERVER-ERROR",
                title=f"Server returned 5xx Error ({resp.status_code})",
                category="Availability",
                severity="low",
                confidence="confirmed",
                location=f"HTTP Response ({final_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-755: Improper Handling of Exceptional Conditions"
            ))

        # 1. Missing Content-Security-Policy
        if "content-security-policy" not in headers:
            evidence = {
                "checked_header": "Content-Security-Policy",
                "observed_headers": list(headers.keys()),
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
                location=f"HTTP Response ({final_url})",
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
                location=f"HTTP Response ({final_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-16: Configuration Error"
            ))

        # 3. Missing X-Frame-Options or frame-ancestors
        if "x-frame-options" not in headers and "frame-ancestors" not in headers.get("content-security-policy", ""):
            evidence = {
                "checked_header": "X-Frame-Options",
                "observed_headers": list(headers.keys()),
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
                location=f"HTTP Response ({final_url})",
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
                location=f"HTTP Response ({final_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-942: Permissive Cross-Domain Policy"
            ))
            
        # 5. Cookie Security
        for k, v in raw_headers:
            if k == "set-cookie":
                v_lower = v.lower()
                missing_flags = []
                if "secure" not in v_lower and final_url.startswith("https"):
                    missing_flags.append("Secure")
                if "httponly" not in v_lower:
                    missing_flags.append("HttpOnly")
                if "samesite" not in v_lower:
                    missing_flags.append("SameSite")
                    
                if missing_flags:
                    cookie_name = v.split("=")[0] if "=" in v else "Unknown"
                    evidence = {
                        "cookie_name": cookie_name,
                        "missing_attributes": missing_flags,
                        "recommendation": "Ensure sensitive cookies have Secure, HttpOnly, and SameSite attributes."
                    }
                    findings.append(Finding(
                        scan_id=scan_id,
                        scanner=self.name,
                        rule_id="HDR-INSECURE-COOKIE",
                        title=f"Insecure Cookie Attributes ({cookie_name})",
                        category="Session Management",
                        severity="low",
                        confidence="likely", # Cannot confirm it's a session cookie without context
                        location=f"HTTP Response ({final_url})",
                        evidence_json=json.dumps(evidence),
                        status="open",
                        cwe="CWE-614: Sensitive Cookie in HTTPS Session Without 'Secure' Attribute"
                    ))
                    
        # 6. HSTS check for HTTPS
        if final_url.startswith("https"):
            if "strict-transport-security" not in headers:
                evidence = {
                    "checked_header": "Strict-Transport-Security",
                    "observed_headers": list(headers.keys()),
                    "recommendation": "Add Strict-Transport-Security (HSTS) to enforce HTTPS connections."
                }
                findings.append(Finding(
                    scan_id=scan_id,
                    scanner=self.name,
                    rule_id="HDR-MISSING-HSTS",
                    title="Missing Strict-Transport-Security (HSTS) Header",
                    category="Security Headers",
                    severity="medium",
                    confidence="confirmed",
                    location=f"HTTP Response ({final_url})",
                    evidence_json=json.dumps(evidence),
                    status="open",
                    cwe="CWE-319: Cleartext Transmission of Sensitive Information"
                ))

        # 7. Redirection Downgrade (Started as HTTPS, ended as HTTP)
        if target_url.startswith("https") and final_url.startswith("http://"):
            evidence = {
                "initial_url": target_url,
                "final_url": final_url,
                "recommendation": "Do not redirect HTTPS traffic to unencrypted HTTP."
            }
            findings.append(Finding(
                scan_id=scan_id,
                scanner=self.name,
                rule_id="NET-HTTPS-DOWNGRADE",
                title="Insecure HTTP Downgrade via Redirect",
                category="Network Security",
                severity="high",
                confidence="confirmed",
                location=f"Redirect chain ({target_url} -> {final_url})",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe="CWE-319: Cleartext Transmission of Sensitive Information"
            ))

        return findings
