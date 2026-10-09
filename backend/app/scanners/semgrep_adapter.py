import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import List, Dict, Any, Tuple

from app.models import Finding
from app.scanners.base import BaseScanner
from app.core.redaction import Redactor

class SemgrepAdapter(BaseScanner):
    """
    Adapter for Semgrep OSS static analysis engine.
    Executes Semgrep locally, captures raw JSON telemetry, and normalizes
    results into standard VibeGuard Finding schemas.
    """
    name = "semgrep"

    def __init__(self, timeout_seconds: float = 12.0):
        self.timeout_seconds = timeout_seconds

    @staticmethod
    def find_executable() -> str | None:
        """Find semgrep executable in PATH or Python scripts directory."""
        # 1. System PATH
        exe = shutil.which("semgrep")
        if exe:
            return exe

        # 2. Python Scripts directory
        py_dir = Path(sys.executable).parent
        candidate = py_dir / "Scripts" / "semgrep.exe"
        if candidate.exists():
            return str(candidate)

        # 3. User roaming scripts (Windows)
        user_scripts = Path.home() / "AppData" / "Roaming" / "Python" / f"Python{sys.version_info.major}{sys.version_info.minor}" / "Scripts" / "semgrep.exe"
        if user_scripts.exists():
            return str(user_scripts)

        return None

    def map_severity(self, semgrep_sev: str) -> str:
        """Map Semgrep severity (ERROR, WARNING, INFO) to VibeGuard severity."""
        sev = semgrep_sev.upper().strip()
        if sev == "ERROR":
            return "high"
        elif sev == "WARNING":
            return "medium"
        elif sev == "INFO":
            return "low"
        return "medium"

    def parse_semgrep_json(self, raw_json: str, scan_id: int) -> Tuple[List[Finding], str, str | None]:
        """
        Parse raw Semgrep JSON output and normalize findings.
        Returns: (findings_list, execution_status, error_message)
        """
        if not raw_json or not raw_json.strip():
            return [], "failed", "Empty output received from Semgrep"

        try:
            data = json.loads(raw_json)
        except json.JSONDecodeError as e:
            return [], "failed", f"Malformed JSON from Semgrep: {str(e)}"

        results = data.get("results", [])
        findings: List[Finding] = []

        for r in results:
            check_id = r.get("check_id", "semgrep.rule")
            path = r.get("path", "unknown_file")
            start = r.get("start", {})
            end = r.get("end", {})
            line_start = start.get("line", 1)
            line_end = end.get("line", line_start)

            extra = r.get("extra", {})
            raw_message = extra.get("message", "Semgrep security finding")
            raw_severity = extra.get("severity", "WARNING")
            lines_snippet = extra.get("lines", "")
            metadata = extra.get("metadata", {})
            cwe_list = metadata.get("cwe", [])
            cwe_str = cwe_list[0] if isinstance(cwe_list, list) and cwe_list else (cwe_list if isinstance(cwe_list, str) else None)

            # Redact snippet
            redacted_snippet = Redactor.redact_text(lines_snippet.strip())

            # Structure normalized evidence
            evidence = {
                "source_tool": "Semgrep OSS",
                "rule_id": check_id,
                "line_start": line_start,
                "line_end": line_end,
                "snippet": redacted_snippet,
                "raw_severity": raw_severity,
                "metadata": {
                    "impact": metadata.get("impact"),
                    "confidence": metadata.get("confidence"),
                    "category": metadata.get("category"),
                    "subcategory": metadata.get("subcategory"),
                    "references": metadata.get("references", [])[:3]
                }
            }

            # Map category
            category = "Static Code Analysis"
            if "jwt" in check_id.lower() or "auth" in check_id.lower():
                category = "Authentication / Cryptography"
            elif "sqli" in check_id.lower() or "injection" in check_id.lower() or "xss" in check_id.lower():
                category = "Injection"
            elif "cors" in check_id.lower() or "header" in check_id.lower():
                category = "Security Misconfiguration"

            finding = Finding(
                scan_id=scan_id,
                scanner=self.name,
                rule_id=f"SEMGREP-{check_id}",
                title=raw_message.split("\n")[0][:120],
                category=category,
                severity=self.map_severity(raw_severity),
                confidence="likely",  # Static analysis produces likely findings until verified
                location=f"{path}:{line_start}",
                evidence_json=json.dumps(evidence),
                status="open",
                cwe=cwe_str
            )
            findings.append(finding)

        return findings, "completed", None

    async def scan(self, scan_id: int, target_url: str, repo_dir: Path | None = None) -> List[Finding]:
        findings, status, err = await self.scan_with_status(scan_id, repo_dir)
        return findings

    async def scan_with_status(self, scan_id: int, repo_dir: Path | None = None) -> Tuple[List[Finding], str, str | None]:
        """
        Execute Semgrep scan against repository directory and return findings with explicit status.
        """
        if not repo_dir or not repo_dir.exists():
            return [], "skipped", "No valid repository directory provided"

        semgrep_bin = self.find_executable()
        if not semgrep_bin:
            return [], "skipped", "Semgrep executable is not installed in the environment"

        cmd = [
            semgrep_bin,
            "scan",
            "--config", "auto",
            "--json",
            "--quiet",
            "--no-git-ignore",
            "--exclude", "node_modules",
            "--exclude", ".git",
            str(repo_dir)
        ]

        try:
            import asyncio
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            
            try:
                stdout_data, stderr_data = await asyncio.wait_for(
                    proc.communicate(), timeout=self.timeout_seconds
                )
            except asyncio.TimeoutError:
                try:
                    proc.kill()
                except Exception:
                    pass
                # wait for process to actually terminate so we don't leave zombies
                await proc.wait()
                return [], "timeout", f"Semgrep execution timed out after {self.timeout_seconds}s"
                
            raw_stdout = stdout_data.decode("utf-8", errors="replace")
            raw_stderr = stderr_data.decode("utf-8", errors="replace")
            
            if not raw_stdout.strip() and raw_stderr:
                return [], "failed", f"Semgrep error: {raw_stderr[:200]}"

            return self.parse_semgrep_json(raw_stdout, scan_id)

        except Exception as ex:
            return [], "failed", f"Semgrep execution failed: {str(ex)}"
