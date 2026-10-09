import json
from pathlib import Path
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlmodel import Session, select
from typing import List

from app.db import get_session
from app.models import Scan, Finding, ScanScoreSnapshot
from app.schemas import ScanCreate, ScanRead, FindingRead, ScoreBreakdown
from app.core.ssrf import SSRFGuard
from app.core.ownership import OwnershipVerifier
from app.core.scoring import ScoringEngine
from app.core.orchestrator import ScanOrchestrator
from app.config import settings

router = APIRouter(prefix="/api/scans", tags=["Scans"])
orchestrator = ScanOrchestrator()

@router.post("", response_model=ScanRead)
async def create_scan(payload: ScanCreate, session: Session = Depends(get_session)):
    # 1. SSRF Safety check
    is_safe, msg = SSRFGuard.is_safe_target(payload.target_url, allow_demo_target=payload.demo_mode)
    if not is_safe:
        raise HTTPException(status_code=400, detail=f"Target URL rejected by SSRF guard: {msg}")

    # 2. Check ownership initially
    ownership_ok, own_msg = await OwnershipVerifier.verify_ownership(payload.target_url)

    scan = Scan(
        target_url=payload.target_url,
        repo_ref=payload.repo_ref,
        status="pending",
        ownership_verified=ownership_ok,
        demo_mode=payload.demo_mode,
        config_json=json.dumps(payload.config or {})
    )
    session.add(scan)
    session.commit()
    session.refresh(scan)
    return scan

@router.post("/{scan_id}/run", response_model=ScanRead)
async def run_scan(scan_id: int, background_tasks: BackgroundTasks, session: Session = Depends(get_session)):
    scan = session.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    # Determine repo directory to scan
    repo_dir = None
    if scan.demo_mode:
        repo_dir = settings.DEMO_WORKING_DIR
    elif scan.repo_ref:
        repo_dir = Path(scan.repo_ref)

    # Launch orchestrator in background
    background_tasks.add_task(orchestrator.execute_scan, scan_id, repo_dir)

    scan.status = "running"
    session.add(scan)
    session.commit()
    session.refresh(scan)
    return scan

@router.post("/{scan_id}/verify-ownership")
async def verify_ownership(scan_id: int, session: Session = Depends(get_session)):
    scan = session.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    ownership_ok, msg = await OwnershipVerifier.verify_ownership(scan.target_url)
    scan.ownership_verified = ownership_ok
    session.add(scan)
    session.commit()
    session.refresh(scan)

    return {
        "scan_id": scan.id,
        "target_url": scan.target_url,
        "ownership_verified": ownership_ok,
        "message": msg
    }

@router.get("/{scan_id}", response_model=ScanRead)
async def get_scan(scan_id: int, session: Session = Depends(get_session)):
    scan = session.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return scan

@router.get("/{scan_id}/findings", response_model=List[FindingRead])
async def get_scan_findings(scan_id: int, session: Session = Depends(get_session)):
    scan = session.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    findings = session.exec(select(Finding).where(Finding.scan_id == scan_id)).all()
    results = []
    for f in findings:
        from app.models import ExploitRun
        runs = session.exec(select(ExploitRun).where(ExploitRun.finding_id == f.id)).all()
        is_proven = any(r.outcome == "reproduced" for r in runs)
        results.append(FindingRead(**f.model_dump(), is_exploit_proven=is_proven))
    return results

@router.get("/{scan_id}/score", response_model=ScoreBreakdown)
async def get_scan_score(scan_id: int, session: Session = Depends(get_session)):
    scan = session.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    findings = session.exec(select(Finding).where(Finding.scan_id == scan_id)).all()
    
    try:
        config = json.loads(scan.config_json or "{}")
    except Exception:
        config = {}
        
    tool_coverage = config.get("tool_coverage", {})
    checks_total = len(tool_coverage) if tool_coverage else 0
    checks_run = sum(1 for v in tool_coverage.values() if v.get("status") == "completed") if tool_coverage else 0
    
    return ScoringEngine.calculate_score(findings, checks_total=checks_total, checks_run=checks_run)
