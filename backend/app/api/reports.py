import json
from typing import Dict, Any, List
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse, JSONResponse
from sqlmodel import Session, select
from datetime import datetime, timezone

from app.db import get_session
from app.models import Scan, Finding
from app.core.scoring import ScoringEngine
from app.core.redaction import Redactor

router = APIRouter(prefix="/api/reports", tags=["Reports"])

def generate_unified_report(scan: Scan, findings: List[Finding], proven_finding_ids: set[int] = None) -> Dict[str, Any]:
    proven_finding_ids = proven_finding_ids or set()
    # Redact finding evidence securely
    redacted_findings = []
    for f in findings:
        redacted_evidence = Redactor.redact_text(f.evidence_json or "{}")
        redacted_explanation = Redactor.redact_text(f.explanation_json or "{}")
        
        redacted_findings.append({
            "id": f.id,
            "scanner": f.scanner,
            "rule_id": f.rule_id,
            "title": f.title,
            "category": f.category,
            "severity": f.severity,
            "confidence": f.confidence,
            "location": f.location,
            "status": f.status,
            "evidence": json.loads(redacted_evidence) if redacted_evidence and redacted_evidence.startswith("{") else redacted_evidence,
            "explanation": json.loads(redacted_explanation) if redacted_explanation and redacted_explanation.startswith("{") else redacted_explanation,
            "cwe": f.cwe,
            "is_exploit_proven": f.id in proven_finding_ids
        })

    # Group by logical categories
    grouped = {
        "verified_fixes": [f for f in redacted_findings if f["status"] == "fixed"],
        "reproduced_exploits": [f for f in redacted_findings if f["status"] == "open" and f.get("is_exploit_proven")],
        "static_findings": [f for f in redacted_findings if f["status"] == "open" and not f.get("is_exploit_proven") and f["scanner"] in ("semgrep", "dependencies")],
        "observed_weaknesses": [f for f in redacted_findings if f["status"] == "open" and not f.get("is_exploit_proven") and f["scanner"] not in ("semgrep", "dependencies")]
    }

    # Parse config json for tool coverage and limitations
    try:
        config = json.loads(scan.config_json or "{}")
    except Exception:
        config = {}
        
    tool_coverage = config.get("tool_coverage", {})
    checks_total = len(tool_coverage) if tool_coverage else 0
    checks_run = sum(1 for v in tool_coverage.values() if v.get("status") == "completed") if tool_coverage else 0

    score_breakdown = ScoringEngine.calculate_score(findings, checks_total=checks_total, checks_run=checks_run)

    return {
        "metadata": {
            "scan_id": scan.id,
            "target_url": scan.target_url,
            "repo_ref": scan.repo_ref,
            "status": scan.status,
            "demo_mode": scan.demo_mode,
            "started_at": scan.started_at.isoformat() if scan.started_at else None,
            "finished_at": scan.finished_at.isoformat() if scan.finished_at else None,
            "generated_at": datetime.now(timezone.utc).isoformat()
        },
        "summary": {
            "score": score_breakdown.score,
            "base_score": score_breakdown.base_score,
            "counts_by_severity": score_breakdown.counts_by_severity,
            "counts_by_confidence": score_breakdown.counts_by_confidence,
            "checks_run": score_breakdown.checks_run,
            "checks_total": score_breakdown.checks_total
        },
        "limitations": [
            "Scanners skipped or failed do not count as successful coverage.",
            "Clean scans do not imply security certification.",
            "Observed weaknesses may require manual context to confirm exploitability."
        ],
        "tool_coverage": tool_coverage,
        "findings": grouped
    }

import html

def generate_html_report(report: Dict[str, Any]) -> str:
    # A simple HTML template that depends on no heavyweight packages
    meta = report["metadata"]
    summary = report["summary"]
    
    safe_url = html.escape(meta['target_url'] or "Unknown Target")
    
    html_output = f"""<!DOCTYPE html>
<html>
<head>
    <title>VibeGuard Security Report - {safe_url}</title>
    <style>
        body {{ font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; max-width: 1200px; margin: 0 auto; padding: 2rem; }}
        h1, h2, h3 {{ color: #2c3e50; border-bottom: 2px solid #eee; padding-bottom: 0.5rem; }}
        .badge {{ display: inline-block; padding: 0.25rem 0.5rem; border-radius: 4px; font-size: 0.875rem; font-weight: bold; }}
        .badge-critical {{ background: #fee2e2; color: #991b1b; }}
        .badge-high {{ background: #fef3c7; color: #92400e; }}
        .badge-medium {{ background: #fef08a; color: #854d0e; }}
        .badge-low {{ background: #dbeafe; color: #1e40af; }}
        .badge-info {{ background: #e5e7eb; color: #374151; }}
        .card {{ border: 1px solid #e5e7eb; border-radius: 8px; padding: 1.5rem; margin-bottom: 1rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }}
        .score-box {{ text-align: center; padding: 2rem; background: #f8fafc; border-radius: 8px; margin: 2rem 0; }}
        .score {{ font-size: 4rem; font-weight: 800; color: #0f172a; margin: 0; }}
        pre {{ background: #1e1e1e; color: #d4d4d4; padding: 1rem; border-radius: 4px; overflow-x: auto; }}
        .limitations {{ background: #fef2f2; border-left: 4px solid #ef4444; padding: 1rem; margin: 1rem 0; }}
    </style>
</head>
<body>
    <h1>Security Report: {safe_url}</h1>
    <p>Generated: {html.escape(meta['generated_at'])} | Status: {html.escape(meta['status'])}</p>
    
    <div class="score-box">
        <h2>Security Score</h2>
        <p class="score">{summary['score']} / {summary['base_score']}</p>
        <p>Scanners Run: {summary['checks_run']} / {summary['checks_total']}</p>
    </div>

    <div class="limitations">
        <h3>Important Limitations</h3>
        <ul>
"""
    for lim in report["limitations"]:
        html_output += f"<li>{html.escape(lim)}</li>"
        
    html_output += """
        </ul>
    </div>
    
    <h2>Findings Summary</h2>
    <ul>
"""
    for sev, count in summary["counts_by_severity"].items():
        if count > 0:
            html_output += f"<li><strong>{html.escape(sev.title())}:</strong> {count}</li>"
            
    html_output += "</ul><h2>Detailed Findings</h2>"
    
    def render_finding(f):
        sev_class = f"badge-{f['severity'].lower()}"
        safe_title = html.escape(f['title'])
        safe_status = html.escape(f['status'])
        safe_conf = html.escape(f['confidence'])
        safe_cat = html.escape(f['category'])
        safe_scan = html.escape(f['scanner'])
        safe_rule = html.escape(f['rule_id'])
        safe_loc = html.escape(f.get('location') or 'Unknown')
        safe_cwe = html.escape(f.get('cwe') or 'N/A')
        
        evidence_str = json.dumps(f['evidence'], indent=2) if isinstance(f['evidence'], dict) else str(f['evidence'])
        safe_evidence = html.escape(evidence_str)
        
        return f"""
        <div class="card">
            <h3>{safe_title} <span class="badge {sev_class}">{f['severity'].upper()}</span></h3>
            <p><strong>Status:</strong> {safe_status} | <strong>Confidence:</strong> {safe_conf} | <strong>Category:</strong> {safe_cat}</p>
            <p><strong>Scanner:</strong> {safe_scan} ({safe_rule})</p>
            <p><strong>Location:</strong> {safe_loc}</p>
            <p><strong>CWE:</strong> {safe_cwe}</p>
            <h4>Evidence (Redacted):</h4>
            <pre>{safe_evidence}</pre>
        </div>
        """
        
    for category_name, finds in report["findings"].items():
        if not finds:
            continue
        html_output += f"<h3>{html.escape(category_name.replace('_', ' ').title())}</h3>"
        for f in finds:
            html_output += render_finding(f)

    html_output += """
    <h2>Tool Coverage</h2>
    <pre>
"""
    html_output += html.escape(json.dumps(report["tool_coverage"], indent=2))
    html_output += """
    </pre>
</body>
</html>
"""
    return html_output

@router.get("/{scan_id}")
async def get_scan_report(
    scan_id: int, 
    format: str = Query("json", description="Output format: json or html"),
    session: Session = Depends(get_session)
):
    scan = session.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
        
    findings = session.exec(select(Finding).where(Finding.scan_id == scan_id)).all()
    
    from app.models import ExploitRun
    runs = session.exec(select(ExploitRun).join(Finding).where(Finding.scan_id == scan_id)).all()
    proven_finding_ids = {r.finding_id for r in runs if r.outcome == "reproduced"}
    
    report = generate_unified_report(scan, findings, proven_finding_ids)
    
    if format.lower() == "html":
        return HTMLResponse(content=generate_html_report(report))
        
    return JSONResponse(content=report)
