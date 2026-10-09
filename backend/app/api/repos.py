import json
import tempfile
import shutil
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, UploadFile, File, Form
from sqlmodel import Session

from app.db import get_session
from app.models import Scan
from app.schemas import ScanRead
from app.core.repo_ingester import SafeRepoIngester
from app.core.orchestrator import ScanOrchestrator
from app.config import settings

router = APIRouter(prefix="/api/repos", tags=["Repos"])
orchestrator = ScanOrchestrator()

async def run_scan_and_cleanup(scan_id: int, repo_dir: Path):
    try:
        await orchestrator.execute_scan(scan_id, repo_dir)
    finally:
        # Safely clean up the temp directory if it's within the system temp folder
        if str(repo_dir).startswith(tempfile.gettempdir()):
            shutil.rmtree(repo_dir, ignore_errors=True)

@router.post("/ingest-git", response_model=ScanRead)
async def ingest_git(target_url: str = Form(...), background_tasks: BackgroundTasks = None, session: Session = Depends(get_session)):
    repo_dir = SafeRepoIngester.ingest_git(target_url)
    
    scan = Scan(
        target_url=target_url,
        repo_ref=str(repo_dir),
        status="running",
        ownership_verified=True,  # Assuming public repos are okay for MVP
        demo_mode=False,
        config_json="{}"
    )
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    if background_tasks:
        background_tasks.add_task(run_scan_and_cleanup, scan.id, repo_dir)
        
    return scan

@router.post("/ingest-zip", response_model=ScanRead)
async def ingest_zip(file: UploadFile = File(...), background_tasks: BackgroundTasks = None, session: Session = Depends(get_session)):
    repo_dir = SafeRepoIngester.ingest_zip(file)
    
    target_url = f"uploaded-zip://{file.filename}"
    scan = Scan(
        target_url=target_url,
        repo_ref=str(repo_dir),
        status="running",
        ownership_verified=True,
        demo_mode=False,
        config_json="{}"
    )
    session.add(scan)
    session.commit()
    session.refresh(scan)
    
    if background_tasks:
        background_tasks.add_task(run_scan_and_cleanup, scan.id, repo_dir)
        
    return scan
