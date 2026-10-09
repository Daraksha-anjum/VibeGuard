from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from typing import List
from app.db import get_session
from app.models import Passport
from app.schemas import PassportRead

router = APIRouter(prefix="/api/passports", tags=["Passports"])

@router.get("", response_model=List[PassportRead])
def list_passports(skip: int = Query(0, ge=0), limit: int = Query(20, le=100), session: Session = Depends(get_session)):
    passports = session.exec(select(Passport).order_by(Passport.issued_at.desc()).offset(skip).limit(limit)).all()
    return passports

@router.get("/{passport_id}", response_model=PassportRead)
def get_passport(passport_id: int, session: Session = Depends(get_session)):
    passport = session.get(Passport, passport_id)
    if not passport:
        raise HTTPException(status_code=404, detail="Passport not found")
    return passport

@router.get("/scan/{scan_id}", response_model=PassportRead)
def get_passport_by_scan(scan_id: int, session: Session = Depends(get_session)):
    passport = session.exec(select(Passport).where(Passport.scan_id == scan_id)).first()
    if not passport:
        raise HTTPException(status_code=404, detail="Passport not found for scan")
    return passport
