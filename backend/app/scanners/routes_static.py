import re
import json
from pathlib import Path
from typing import List, Dict, Any

from app.models import Finding
from app.scanners.base import BaseScanner

class RouteStaticScanner(BaseScanner):
    name = "routes"

    def scan_file_for_routes(self, file_path: Path, scan_id: int) -> List[Finding]:
        findings: List[Finding] = []
        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return findings

        lines = content.splitlines()

        for line_num, line in enumerate(lines, start=1):
            line_str = line.strip()
            # Express / Node routing match
            if ("pathname.match" in line_str or "router.get" in line_str or "app.get" in line_str) and \
               any(k in line_str for k in ["notes", "user", "order", "item", "doc", "account"]):

                # Extract snippet around handler (25 lines forward)
                raw_snippet_lines = lines[max(0, line_num - 1):min(len(lines), line_num + 25)]

                # Remove single-line comments so comments like "// Missing owner_id === user.id check" don't mask the flaw
                code_only_lines = []
                for sl in raw_snippet_lines:
                    cleaned = re.sub(r'//.*$', '', sl).strip()
                    if cleaned:
                        code_only_lines.append(cleaned)
                code_snippet = "\n".join(code_only_lines)

                # Check if handler queries database by ID
                has_id_query = ("SELECT" in code_snippet or "findById" in code_snippet or ".findUnique" in code_snippet or ".get(" in code_snippet) and \
                               ("WHERE id" in code_snippet or "where: { id" in code_snippet or "WHERE id =" in code_snippet or "WHERE id = ?" in code_snippet)

                # Check if authorization comparison exists in executable code
                has_owner_check = ("owner_id" in code_snippet or "user_id" in code_snippet or "userId" in code_snippet) and \
                                  ("===" in code_snippet or "==" in code_snippet or "!==" in code_snippet or "!=" in code_snippet) and \
                                  ("sendJson(res, 403" in code_snippet or "res.status(403)" in code_snippet or "status_code=403" in code_snippet or "Forbidden" in code_snippet or "throw" in code_snippet)

                if has_id_query and not has_owner_check:
                    endpoint_label = "/api/notes/{id}" if "notes" in line_str else "/api/resource/{id}"
                    evidence = {
                        "endpoint_candidate": endpoint_label,
                        "method": "GET",
                        "line_number": line_num,
                        "file": file_path.name,
                        "vulnerability_hypothesis": "Static analysis detected entity retrieval by ID without an active ownership verification check before returning record to client.",
                        "recommended_plan": "Propose read-only exploit using User A session to request User B's private record."
                    }

                    findings.append(Finding(
                        scan_id=scan_id,
                        scanner=self.name,
                        rule_id="ROUTE-IDOR-CANDIDATE",
                        title=f"Potential Insecure Direct Object Reference (IDOR) on {endpoint_label}",
                        category="Authorization",
                        severity="critical",
                        confidence="likely",  # Static analysis produces LIKELY until active exploit PROVES it
                        location=f"{file_path.name}:{line_num}",
                        evidence_json=json.dumps(evidence),
                        status="open",
                        cwe="CWE-639: Authorization Bypass Through User-Controlled Key (IDOR)"
                    ))
        return findings

    async def scan(self, scan_id: int, target_url: str, repo_dir: Path | None = None) -> List[Finding]:
        findings: List[Finding] = []
        if not repo_dir or not repo_dir.exists():
            return findings

        valid_exts = {".js", ".ts", ".py"}
        for f in repo_dir.rglob("*"):
            if f.is_file() and f.suffix in valid_exts and "node_modules" not in f.parts and ".git" not in f.parts:
                findings.extend(self.scan_file_for_routes(f, scan_id))

        return findings
