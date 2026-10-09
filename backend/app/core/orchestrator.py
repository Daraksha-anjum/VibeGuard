import json
import asyncio
import time
from pathlib import Path
from typing import List, Dict, Any
from datetime import datetime, timezone
from sqlmodel import Session, select

from app.models import Scan, Finding, ScanScoreSnapshot
from app.db import engine
from app.core.events import event_bus
from app.core.scoring import ScoringEngine
from app.ai.interpreter import PlainEnglishInterpreter
from app.scanners.headers import HeaderScanner
from app.scanners.secrets import SecretScanner
from app.scanners.dependencies import DependencyScanner
from app.scanners.routes_static import RouteStaticScanner
from app.scanners.baas_probes import BaaSProbeScanner
from app.scanners.semgrep_adapter import SemgrepAdapter
from app.config import settings

class ScanOrchestrator:
    """
    Coordinates execution of all deterministic and integrated security engines,
    tracks transparent tool execution statuses (completed, skipped, failed, timeout),
    attaches grounded plain-English explanations to every finding,
    persists normalized findings to DB, computes deterministic scores, and streams updates via SSE.
    """

    def __init__(self):
        self.scanners = [
            HeaderScanner(),
            SecretScanner(),
            DependencyScanner(),
            RouteStaticScanner(),
            SemgrepAdapter(),
            BaaSProbeScanner()
        ]

    async def execute_scan(self, scan_id: int, repo_dir: Path | None = None):
        target_url = ""
        with Session(engine) as session:
            scan = session.get(Scan, scan_id)
            if not scan:
                return

            scan.status = "running"
            scan.started_at = datetime.now(timezone.utc)
            target_url = scan.target_url
            if repo_dir is None:
                if scan.demo_mode:
                    repo_dir = settings.DEMO_WORKING_DIR
                elif scan.repo_ref:
                    repo_dir = Path(scan.repo_ref)
            session.add(scan)
            session.commit()

        all_findings: List[Finding] = []
        total_scanners = len(self.scanners)
        tool_coverage_report: Dict[str, Dict[str, Any]] = {}

        for idx, scanner in enumerate(self.scanners, start=1):
            scanner_name = scanner.name
            start_time = time.time()

            # 1. Notify scanner started
            await event_bus.publish(scan_id, "scanner_started", {
                "scanner": scanner_name,
                "progress": f"{idx}/{total_scanners}",
                "message": f"Executing {scanner_name} engine..."
            })

            await asyncio.sleep(0.15)

            try:
                # 2. Execute scanner with status tracking
                if hasattr(scanner, "scan_with_status") and scanner_name == "semgrep":
                    findings, status, err_msg = await scanner.scan_with_status(scan_id, repo_dir)
                else:
                    findings = await scanner.scan(scan_id, target_url, repo_dir)
                    status = "completed"
                    err_msg = None

                duration_ms = int((time.time() - start_time) * 1000)

                # Record tool coverage
                tool_coverage_report[scanner_name] = {
                    "status": status,
                    "findings_count": len(findings),
                    "duration_ms": duration_ms,
                    "error": err_msg
                }

                # Publish tool status update
                await event_bus.publish(scan_id, "tool_status_update", {
                    "scanner": scanner_name,
                    "status": status,
                    "findings_count": len(findings),
                    "duration_ms": duration_ms,
                    "error": err_msg
                })

                if status == "completed" and findings:
                    # 3. Attach deterministic plain-English explanations
                    for f in findings:
                        explanation = PlainEnglishInterpreter.generate_deterministic_explanation(f)
                        f.explanation_json = json.dumps(explanation.model_dump())

                    # 4. Persist and stream each finding
                    saved_findings = []
                    with Session(engine) as session:
                        for f in findings:
                            session.add(f)
                        session.commit()
                        for f in findings:
                            session.refresh(f)
                            saved_findings.append(f)

                    for f in saved_findings:
                        all_findings.append(f)
                        await event_bus.publish(scan_id, "finding_found", {
                            "id": f.id,
                            "scanner": f.scanner,
                            "title": f.title,
                            "severity": f.severity,
                            "confidence": f.confidence,
                            "location": f.location,
                            "status": f.status,
                            "explanation": json.loads(f.explanation_json or "{}")
                        })

                    # 5. Stream updated score
                    current_score = ScoringEngine.calculate_score(all_findings)
                    await event_bus.publish(scan_id, "score_update", {
                        "score": current_score.score,
                        "counts": current_score.counts_by_confidence
                    })

            except Exception as e:
                tool_coverage_report[scanner_name] = {
                    "status": "failed",
                    "findings_count": 0,
                    "duration_ms": int((time.time() - start_time) * 1000),
                    "error": str(e)
                }
                await event_bus.publish(scan_id, "scanner_error", {
                    "scanner": scanner_name,
                    "error": str(e)
                })

        # 6. Complete scan and save snapshot + tool coverage report
        score_breakdown = ScoringEngine.calculate_score(all_findings)
        with Session(engine) as session:
            scan = session.get(Scan, scan_id)
            if scan:
                scan.status = "completed"
                scan.finished_at = datetime.now(timezone.utc)
                # Store coverage in scan config
                try:
                    cfg = json.loads(scan.config_json or "{}")
                    cfg["tool_coverage"] = tool_coverage_report
                    scan.config_json = json.dumps(cfg)
                except Exception:
                    pass

                session.add(scan)

                snapshot = ScanScoreSnapshot(
                    scan_id=scan.id,
                    label="before",
                    score=score_breakdown.score,
                    counts_json=json.dumps(score_breakdown.counts_by_confidence)
                )
                session.add(snapshot)
                session.commit()

        await event_bus.publish(scan_id, "scan_complete", {
            "scan_id": scan_id,
            "status": "completed",
            "findings_count": len(all_findings),
            "final_score": score_breakdown.score,
            "tool_coverage": tool_coverage_report
        })
