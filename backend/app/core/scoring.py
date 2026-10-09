from typing import List, Dict, Any
from app.models import Finding
from app.schemas import ScoreBreakdown

SEVERITY_DEDUCTIONS = {
    "critical": 25,
    "high": 12,
    "medium": 5,
    "low": 2,
    "info": 0
}

CONFIDENCE_MULTIPLIERS = {
    "confirmed": 1.0,
    "likely": 0.5,
    "needs_review": 0.0
}

class ScoringEngine:
    """
    Computes a deterministic security posture score based on verified and likely findings.
    Formula:
      Base Score: 100
      Deduction = sum(SEVERITY_DEDUCTIONS[severity] * CONFIDENCE_MULTIPLIERS[confidence]) for open findings.
      Fixed findings = 0 deduction.
      Floor: 0
    """

    @classmethod
    def calculate_score(cls, findings: List[Finding], checks_total: int = 14, checks_run: int = 14) -> ScoreBreakdown:
        score = 100.0
        deductions_dict: Dict[str, int] = {}
        counts_by_severity = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
        counts_by_confidence = {"confirmed": 0, "likely": 0, "needs_review": 0, "fixed": 0}

        for f in findings:
            sev = f.severity.lower()
            conf = f.confidence.lower()
            status = f.status.lower()

            if status == "fixed":
                counts_by_confidence["fixed"] += 1
                continue

            if sev in counts_by_severity:
                counts_by_severity[sev] += 1
            if conf in counts_by_confidence:
                counts_by_confidence[conf] += 1

            sev_deduction = SEVERITY_DEDUCTIONS.get(sev, 0)
            conf_multiplier = CONFIDENCE_MULTIPLIERS.get(conf, 0.0)
            net_deduction = sev_deduction * conf_multiplier

            if net_deduction > 0:
                key = f"{f.title} ({sev.upper()} - {conf.upper()})"
                deductions_dict[key] = int(net_deduction)
                score -= net_deduction

        final_score = max(0, int(round(score)))

        return ScoreBreakdown(
            score=final_score,
            base_score=100,
            deductions=deductions_dict,
            counts_by_severity=counts_by_severity,
            counts_by_confidence=counts_by_confidence,
            checks_total=checks_total,
            checks_run=checks_run
        )
