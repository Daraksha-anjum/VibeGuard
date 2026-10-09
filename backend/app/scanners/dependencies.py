import json
import httpx
from pathlib import Path
from typing import List, Dict, Any

from app.models import Finding
from app.scanners.base import BaseScanner

# Bundled offline fallback advisories for reliable offline hackathon demos
OFFLINE_OSV_CACHE: Dict[str, Dict[str, Any]] = {
    "npm:minimist@1.2.5": {
        "id": "GHSA-xvch-5gv4-984h",
        "aliases": ["CVE-2021-44906"],
        "summary": "Prototype Pollution in minimist",
        "severity": "high",
        "fixed": "1.2.6"
    },
    "npm:jsonwebtoken@8.5.1": {
        "id": "GHSA-hjrf-2m68-5959",
        "aliases": ["CVE-2022-23529"],
        "summary": "jsonwebtoken insecure key retrieval allows arbitrary code execution",
        "severity": "high",
        "fixed": "9.0.0"
    }
}

class DependencyScanner(BaseScanner):
    name = "dependencies"

    def parse_package_json(self, file_path: Path) -> List[Dict[str, str]]:
        packages = []
        try:
            data = json.loads(file_path.read_text(encoding="utf-8"))
            deps = {**data.get("dependencies", {}), **data.get("devDependencies", {})}
            for name, ver in deps.items():
                clean_ver = ver.lstrip("^~>=<")
                packages.append({
                    "ecosystem": "npm",
                    "name": name,
                    "version": clean_ver
                })
        except Exception:
            pass
        return packages

    def parse_requirements_txt(self, file_path: Path) -> List[Dict[str, str]]:
        packages = []
        try:
            lines = file_path.read_text(encoding="utf-8").splitlines()
            for line in lines:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if "==" in line:
                    name, ver = line.split("==", 1)
                    packages.append({
                        "ecosystem": "PyPI",
                        "name": name.strip(),
                        "version": ver.strip()
                    })
        except Exception:
            pass
        return packages

    async def query_osv_batch(self, packages: List[Dict[str, str]]) -> tuple[List[Dict[str, Any]], str]:
        """Queries OSV.dev batch endpoint or falls back to offline cache."""
        if not packages:
            return [], "LIVE"

        queries = [
            {"package": {"name": p["name"], "ecosystem": p["ecosystem"]}, "version": p["version"]}
            for p in packages
        ]

        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                res = await client.post("https://api.osv.dev/v1/querybatch", json={"queries": queries})
                if res.status_code == 200:
                    results = res.json().get("results", [])
                    return results, "LIVE"
        except Exception:
            pass

        # Offline Fallback
        results = []
        for p in packages:
            cache_key = f"{p['ecosystem'].lower()}:{p['name']}@{p['version']}"
            if cache_key in OFFLINE_OSV_CACHE:
                cached = OFFLINE_OSV_CACHE[cache_key]
                results.append({
                    "vulns": [{
                        "id": cached["id"],
                        "aliases": cached["aliases"],
                        "summary": cached["summary"],
                        "database_specific": {"severity": cached["severity"].upper()}
                    }]
                })
            else:
                results.append({"vulns": []})
        return results, "OFFLINE FALLBACK"

    async def scan(self, scan_id: int, target_url: str, repo_dir: Path | None = None) -> List[Finding]:
        findings: List[Finding] = []
        if not repo_dir or not repo_dir.exists():
            return findings

        # 1. Collect dependencies
        all_packages: List[Dict[str, str]] = []
        location_map: Dict[str, str] = {}

        package_json = repo_dir / "package.json"
        if package_json.exists():
            npm_pkgs = self.parse_package_json(package_json)
            for p in npm_pkgs:
                key = f"{p['ecosystem']}:{p['name']}"
                location_map[key] = "package.json"
                all_packages.append(p)

        req_txt = repo_dir / "requirements.txt"
        if req_txt.exists():
            py_pkgs = self.parse_requirements_txt(req_txt)
            for p in py_pkgs:
                key = f"{p['ecosystem']}:{p['name']}"
                location_map[key] = "requirements.txt"
                all_packages.append(p)

        if not all_packages:
            return findings

        # 2. Query OSV
        results, source_mode = await self.query_osv_batch(all_packages)

        # 3. Build findings
        for idx, p in enumerate(all_packages):
            if idx < len(results):
                vulns = results[idx].get("vulns", [])
                for v in vulns:
                    vuln_id = v.get("id", "UNKNOWN-CVE")
                    aliases = v.get("aliases", [])
                    cve_id = aliases[0] if aliases else vuln_id
                    summary = v.get("summary", f"Vulnerable dependency: {p['name']}@{p['version']}")
                    
                    evidence = {
                        "package": p["name"],
                        "installed_version": p["version"],
                        "ecosystem": p["ecosystem"],
                        "advisory_id": vuln_id,
                        "aliases": aliases,
                        "summary": summary,
                        "data_source": source_mode,
                        "location": location_map.get(f"{p['ecosystem']}:{p['name']}", "manifest")
                    }

                    finding = Finding(
                        scan_id=scan_id,
                        scanner=self.name,
                        rule_id=f"DEP-{cve_id}",
                        title=f"Vulnerable Dependency: {p['name']}@{p['version']} ({cve_id})",
                        category="Vulnerable Dependencies",
                        severity="high",
                        confidence="likely",  # Dependency vulnerabilities are likely because reachability is not proven
                        location=f"{location_map.get(f'{p['ecosystem']}:{p['name']}', 'manifest')}",
                        evidence_json=json.dumps(evidence),
                        status="open",
                        cwe="CWE-1395: Dependency on Vulnerable Third-Party Component"
                    )
                    findings.append(finding)

        return findings
