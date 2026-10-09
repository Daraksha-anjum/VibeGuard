import re
import math
import json
import httpx
from pathlib import Path
from typing import List, Dict, Any
from urllib.parse import urljoin

from app.models import Finding
from app.scanners.base import BaseScanner
from app.core.redaction import Redactor

# Secret detection rules
SECRET_RULES: List[Dict[str, Any]] = [
    {
        "id": "SEC-AWS-KEY",
        "title": "Hardcoded AWS Access Key",
        "regex": r"(?:A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}",
        "severity": "critical",
        "min_entropy": 3.0
    },
    {
        "id": "SEC-AWS-SECRET",
        "title": "AWS Secret Access Key",
        "regex": r"(?i)aws_secret_access_key\s*[:=]\s*['\"]([A-Za-z0-9/+=]{40})['\"]",
        "severity": "critical",
        "min_entropy": 3.5
    },
    {
        "id": "SEC-GOOGLE-KEY",
        "title": "Hardcoded Google / Firebase API Key",
        "regex": r"AIza[0-9A-Za-z-_]{35}",
        "severity": "high",
        "min_entropy": 3.2
    },
    {
        "id": "SEC-STRIPE-KEY",
        "title": "Hardcoded Stripe Key",
        "regex": r"(?:sk|pk|rk)_(?:live|test)_[0-9a-zA-Z]{24,99}",
        "severity": "high",
        "min_entropy": 3.0
    },
    {
        "id": "SEC-GITHUB-TOKEN",
        "title": "GitHub Personal Access Token",
        "regex": r"gh[pousr]_[A-Za-z0-9_]{36,255}",
        "severity": "critical",
        "min_entropy": 3.5
    },
    {
        "id": "SEC-SLACK-TOKEN",
        "title": "Slack API / Bot Token",
        "regex": r"xox[baprs]-[0-9]{10,13}-[0-9]{10,13}[a-zA-Z0-9-]*",
        "severity": "high",
        "min_entropy": 3.0
    },
    {
        "id": "SEC-JWT-SECRET",
        "title": "Hardcoded JWT Signing Secret",
        "regex": r"(?i)(?:jwt_secret|jwt_key|secret_key)\s*[:=]\s*['\"]([^'\"]{8,64})['\"]",
        "severity": "high",
        "min_entropy": 2.5
    },
    {
        "id": "SEC-PASSWORD-ASSIGNMENT",
        "title": "Hardcoded Password Assignment",
        "regex": r"(?i)(?:password|passwd|db_password)\s*[:=]\s*['\"]([^'\"]{6,64})['\"]",
        "severity": "medium",
        "min_entropy": 2.2
    },
    {
        "id": "SEC-GENERIC-API-KEY",
        "title": "Generic High-Entropy API Key / Token",
        "regex": r"(?i)(?:api_key|apikey|auth_token|access_token|private_key)\s*[:=]\s*['\"]([A-Za-z0-9_\-]{16,64})['\"]",
        "severity": "medium",
        "min_entropy": 3.2
    },
    {
        "id": "SEC-OPENAI-KEY",
        "title": "OpenAI API Key",
        "regex": r"sk-[a-zA-Z0-9]{20}T3BlbkFJ[a-zA-Z0-9]{20}|sk-proj-[a-zA-Z0-9_-]{48,}",
        "severity": "critical",
        "min_entropy": 3.5
    },
    {
        "id": "SEC-SENDGRID-KEY",
        "title": "SendGrid API Key",
        "regex": r"SG\.[a-zA-Z0-9_-]{22}\.[a-zA-Z0-9_-]{43}",
        "severity": "high",
        "min_entropy": 3.5
    },
    {
        "id": "SEC-TWILIO-KEY",
        "title": "Twilio API Key / Auth Token",
        "regex": r"SK[0-9a-fA-F]{32}|AC[0-9a-fA-F]{32}",
        "severity": "high",
        "min_entropy": 3.0
    }
]

# Placeholder filters to eliminate common false positives in demo/sample code
PLACEHOLDER_SUBSTRINGS = [
    "your_key", "your_api_key", "your_secret", "replace_me", "insert_key_here",
    "todo", "changeme", "example", "placeholder", "xxxx", "123456", "000000",
    "dummy", "fake", "temp", "env_var", "<key>", "${"
]

def shannon_entropy(data: str) -> float:
    """Calculate Shannon entropy to measure character randomness."""
    if not data:
        return 0.0
    entropy = 0.0
    for x in set(data):
        p_x = float(data.count(x)) / len(data)
        if p_x > 0:
            entropy += - p_x * math.log2(p_x)
    return entropy

def is_placeholder(val: str) -> bool:
    """Check if value matches known documentation or placeholder keywords."""
    low = val.lower()
    if any(p in low for p in PLACEHOLDER_SUBSTRINGS):
        return True
    if len(set(val)) <= 3:  # e.g. "aaaaaaaa"
        return True
    return False

class SecretScanner(BaseScanner):
    name = "secrets"

    def __init__(self):
        self.compiled_rules = [
            {**r, "compiled": re.compile(r["regex"])}
            for r in SECRET_RULES
        ]

    def scan_text(self, content: str, location_label: str, scan_id: int) -> List[Finding]:
        findings = []
        lines = content.splitlines()

        for line_num, line in enumerate(lines, start=1):
            if len(line.strip()) == 0 or line.strip().startswith(("//", "#", "/*", "*")):
                # Check for explicit secrets even in comments if entropy is high
                pass

            for rule in self.compiled_rules:
                for match in rule["compiled"].finditer(line):
                    secret_val = match.group(1) if match.groups() else match.group(0)

                    # Entropy check
                    ent = shannon_entropy(secret_val)
                    if ent < rule["min_entropy"]:
                        continue

                    # Filter obvious placeholders
                    if is_placeholder(secret_val):
                        continue

                    # Build evidence
                    redacted_snippet = Redactor.redact_text(line.strip())
                    evidence = {
                        "matched_rule": rule["id"],
                        "line_number": line_num,
                        "location": location_label,
                        "snippet": redacted_snippet,
                        "entropy": round(ent, 2),
                        "masked_sample": f"{secret_val[:4]}...[{len(secret_val)} chars]"
                    }

                    finding = Finding(
                        scan_id=scan_id,
                        scanner=self.name,
                        rule_id=rule["id"],
                        title=rule["title"],
                        category="Hardcoded Secrets",
                        severity=rule["severity"],
                        confidence="likely",  # Static secrets are likely unless live-verified
                        location=f"{location_label}:{line_num}",
                        evidence_json=json.dumps(evidence),
                        status="open",
                        cwe="CWE-798: Use of Hard-coded Credentials"
                    )
                    findings.append(finding)
        return findings

    async def scan(self, scan_id: int, target_url: str, repo_dir: Path | None = None) -> List[Finding]:
        findings: List[Finding] = []
        scanned_locations = set()

        # 1. Scan Local Repository Files
        if repo_dir and repo_dir.exists():
            ignore_dirs = {".git", "node_modules", ".venv", "venv", "__pycache__", "dist", "build"}
            valid_extensions = {".js", ".ts", ".jsx", ".tsx", ".py", ".json", ".env", ".env.local", ".html", ".yaml", ".yml"}

            for file_path in repo_dir.rglob("*"):
                if file_path.is_file():
                    if any(part in ignore_dirs for part in file_path.parts):
                        continue
                    if file_path.suffix.lower() not in valid_extensions and not file_path.name.startswith(".env"):
                        continue

                    try:
                        content = file_path.read_text(encoding="utf-8", errors="ignore")
                        rel_path = file_path.relative_to(repo_dir).as_posix()
                        res = self.scan_text(content, rel_path, scan_id)
                        findings.extend(res)
                        scanned_locations.add(rel_path)
                    except Exception:
                        pass

        # 2. Scan Target Frontend HTML & Linked JS Bundles
        try:
            async with httpx.AsyncClient(timeout=4.0, follow_redirects=True) as client:
                resp = await client.get(target_url)
                if resp.status_code == 200:
                    html = resp.text
                    findings.extend(self.scan_text(html, "Frontend HTML (homepage)", scan_id))

                    # Find same-origin script sources
                    script_srcs = re.findall(r'<script[^>]+src=["\']([^"\']+)["\']', html)
                    for src in script_srcs:
                        if src.startswith("http://") or src.startswith("https://"):
                            script_url = src
                        else:
                            script_url = urljoin(target_url, src)

                        try:
                            s_resp = await client.get(script_url)
                            if s_resp.status_code == 200:
                                js_content = s_resp.text
                                findings.extend(self.scan_text(js_content, f"Frontend Bundle ({src})", scan_id))
                        except Exception:
                            pass
        except Exception:
            pass

        return findings
