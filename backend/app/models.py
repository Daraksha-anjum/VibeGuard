from datetime import datetime, timezone
from typing import Optional, List
from sqlmodel import SQLModel, Field, Relationship

def utc_now() -> datetime:
    return datetime.now(timezone.utc)

class Scan(SQLModel, table=True):
    __tablename__ = "scans"

    id: Optional[int] = Field(default=None, primary_key=True)
    target_url: str
    repo_ref: Optional[str] = None
    status: str = Field(default="pending")  # pending, running, completed, failed
    started_at: datetime = Field(default_factory=utc_now)
    finished_at: Optional[datetime] = None
    commit_hash: Optional[str] = None
    ownership_verified: bool = Field(default=False)
    demo_mode: bool = Field(default=True)
    config_json: str = Field(default="{}")

    findings: List["Finding"] = Relationship(back_populates="scan")
    score_snapshots: List["ScanScoreSnapshot"] = Relationship(back_populates="scan")
    passports: List["Passport"] = Relationship(back_populates="scan")


class Finding(SQLModel, table=True):
    __tablename__ = "findings"

    id: Optional[int] = Field(default=None, primary_key=True)
    scan_id: int = Field(foreign_key="scans.id", index=True)
    scanner: str  # secrets, dependencies, headers, routes, baas
    rule_id: str
    title: str
    category: str
    severity: str  # critical, high, medium, low, info
    confidence: str  # confirmed, likely, needs_review
    location: str
    evidence_json: str = Field(default="{}")
    status: str = Field(default="open")  # open, fixed, regressed
    explanation_json: Optional[str] = None
    cwe: Optional[str] = None
    fix_json: Optional[str] = None

    scan: Optional[Scan] = Relationship(back_populates="findings")
    exploit_runs: List["ExploitRun"] = Relationship(back_populates="finding")
    patches: List["Patch"] = Relationship(back_populates="finding")


class ExploitRun(SQLModel, table=True):
    __tablename__ = "exploit_runs"

    id: Optional[int] = Field(default=None, primary_key=True)
    finding_id: int = Field(foreign_key="findings.id", index=True)
    plan_json: str = Field(default="{}")
    requests_log_json: str = Field(default="[]")
    outcome: str  # reproduced, not_reproduced, error
    run_type: str = Field(default="initial")  # initial, replay
    ran_at: datetime = Field(default_factory=utc_now)

    finding: Optional[Finding] = Relationship(back_populates="exploit_runs")


class Patch(SQLModel, table=True):
    __tablename__ = "patches"

    id: Optional[int] = Field(default=None, primary_key=True)
    finding_id: int = Field(foreign_key="findings.id", index=True)
    diff: str
    applied: bool = Field(default=False)
    replay_exploit_run_id: Optional[int] = None

    finding: Optional[Finding] = Relationship(back_populates="patches")


class Passport(SQLModel, table=True):
    __tablename__ = "passports"

    id: Optional[int] = Field(default=None, primary_key=True)
    scan_id: int = Field(foreign_key="scans.id", index=True)
    payload_json: str
    signature: str
    issued_at: datetime = Field(default_factory=utc_now)
    expires_at: datetime

    scan: Optional[Scan] = Relationship(back_populates="passports")


class ScanScoreSnapshot(SQLModel, table=True):
    __tablename__ = "scan_score_snapshots"

    id: Optional[int] = Field(default=None, primary_key=True)
    scan_id: int = Field(foreign_key="scans.id", index=True)
    label: str  # before, after
    score: int
    counts_json: str = Field(default="{}")

    scan: Optional[Scan] = Relationship(back_populates="score_snapshots")
