from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.db import get_session
from app.models import Finding, Patch, Scan
from app.schemas import PatchRead, PatchCreate
from app.core.patcher import Patcher
from app.core.events import event_bus

router = APIRouter(prefix="/api/findings/{finding_id}", tags=["Patches"])

@router.get("/patch-proposal")
async def get_patch_proposal(finding_id: int, session: Session = Depends(get_session)):
    finding = session.get(Finding, finding_id)
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")

    diff = Patcher.get_proposed_patch(finding)
    return {
        "finding_id": finding_id,
        "diff": diff,
        "description": "Enforce object-level authorization (ownership check) before returning note data."
    }

@router.post("/apply-patch", response_model=PatchRead)
async def apply_patch(finding_id: int, session: Session = Depends(get_session)):
    finding = session.get(Finding, finding_id)
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")

    success, msg, patch_record = Patcher.apply_patch(finding)
    if not success:
        raise HTTPException(status_code=400, detail=f"Failed to apply patch: {msg}")

    scan = session.get(Scan, finding.scan_id)
    if scan:
        await event_bus.publish(scan.id, "patch_applied", {
            "finding_id": finding_id,
            "message": msg
        })

    return PatchRead(
        id=patch_record.id or 0,
        finding_id=finding_id,
        diff=patch_record.diff,
        applied=patch_record.applied,
        replay_exploit_run_id=patch_record.replay_exploit_run_id
    )

@router.get("/patches", response_model=List[PatchRead])
async def get_patches(finding_id: int, session: Session = Depends(get_session)):
    patches = session.exec(select(Patch).where(Patch.finding_id == finding_id)).all()
    return [
        PatchRead(
            id=p.id or 0,
            finding_id=p.finding_id,
            diff=p.diff,
            applied=p.applied,
            replay_exploit_run_id=p.replay_exploit_run_id
        )
        for p in patches
    ]
