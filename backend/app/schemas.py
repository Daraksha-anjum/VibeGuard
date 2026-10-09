from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class ScanCreate(BaseModel):
    target_url: str
    repo_ref: Optional[str] = None
    demo_mode: bool = True
    config: Optional[Dict[str, Any]] = None

class ScanRead(BaseModel):
    id: int
    target_url: str
    repo_ref: Optional[str] = None
    status: str
    started_at: datetime
    finished_at: Optional[datetime] = None
    commit_hash: Optional[str] = None
    ownership_verified: bool
    demo_mode: bool
    config_json: str

class FindingRead(BaseModel):
    id: int
    scan_id: int
    scanner: str
    rule_id: str
    title: str
    category: str
    severity: str
    confidence: str
    location: str
    evidence_json: str
    status: str
    explanation_json: Optional[str] = None
    cwe: Optional[str] = None
    fix_json: Optional[str] = None

class ExploitStep(BaseModel):
    step_number: int
    method: str  # GET, HEAD, POST (only for login)
    endpoint: str
    purpose: str
    headers: Dict[str, str] = Field(default_factory=dict)
    body: Optional[Dict[str, Any]] = None
    expected_status: Optional[int] = None
    is_login: bool = False

class ExploitPlan(BaseModel):
    finding_id: int
    target_url: str
    login_endpoint: str
    resource_template: str
    user_a: Dict[str, str]  # e.g. {"username": "alice", "password": "password123"}
    user_b: Dict[str, str]  # e.g. {"username": "bob", "password": "password123"}
    user_b_resource_id: str
    expected_marker: str = "BOB_SECRET_NOTE_NEXORA_2026"
    steps: List[ExploitStep] = Field(default_factory=list)
    policy_passed: bool = False
    policy_notes: List[str] = Field(default_factory=list)

class ExploitRequestLog(BaseModel):
    step_number: int
    method: str
    url: str
    purpose: str
    status_code: Optional[int] = None
    response_headers: Dict[str, str] = Field(default_factory=dict)
    redacted_response_body: str = ""
    timing_ms: float = 0.0
    evidence_found: bool = False
    notes: str = ""

class ExploitRunResult(BaseModel):
    id: int
    finding_id: int
    outcome: str  # reproduced, not_reproduced, error
    run_type: str  # initial, replay
    ran_at: datetime
    requests_log: List[ExploitRequestLog] = Field(default_factory=list)
    summary: str

class PatchCreate(BaseModel):
    finding_id: int
    diff: str

class PatchRead(BaseModel):
    id: int
    finding_id: int
    diff: str
    applied: bool
    replay_exploit_run_id: Optional[int] = None

class ScoreBreakdown(BaseModel):
    score: int
    base_score: int = 100
    deductions: Dict[str, int] = Field(default_factory=dict)
    counts_by_severity: Dict[str, int] = Field(default_factory=dict)
    counts_by_confidence: Dict[str, int] = Field(default_factory=dict)
    checks_total: int = 0
    checks_run: int = 0

class PassportPayload(BaseModel):
    app_url: str
    commit_hash: Optional[str] = "local-demo-target"
    issued_at: str
    expires_at: str
    score: int
    counts: Dict[str, int]
    checks_executed: List[str]
    passed_checks: List[str]
    failed_checks: List[str]
    not_tested: List[str]
    demo_status: str
    limitations: str

class PassportRead(BaseModel):
    id: int
    scan_id: int
    payload: PassportPayload
    signature: str
    issued_at: datetime
    expires_at: datetime
    is_valid: bool = True

class HealthResponse(BaseModel):
    status: str
    backend: str
    database: str
    demo_target: str
    llm_available: bool
    cache_mode: bool
    timestamp: datetime
