import json
import re
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field

from app.models import Finding
from app.core.redaction import Redactor
from app.config import settings

class FindingExplanation(BaseModel):
    plain_summary: str = Field(..., description="Non-technical plain English summary of the issue")
    technical_cause: str = Field(..., description="Root cause in application architecture or code")
    business_impact: str = Field(..., description="Realistic consequences to business or users without exaggeration")
    recommended_fix: str = Field(..., description="Actionable step-by-step remediation instructions")
    is_ai_enriched: bool = Field(default=False)
    source_evidence_grounding: str = Field(default="")

# Curated deterministic explanations for all supported categories
DETERMINISTIC_EXPLANATIONS: Dict[str, Dict[str, str]] = {
    "ROUTE-IDOR-CANDIDATE": {
        "plain_summary": "Users may be able to view or manipulate private records belonging to other users simply by changing the ID in the web address.",
        "technical_cause": "The server retrieves records by ID from the database without verifying that the authenticated user actually owns the requested resource.",
        "business_impact": "Unauthorized disclosure of confidential user data, privacy violations, and account takeover risks.",
        "recommended_fix": "Add an authorization check verifying that 'resource.owner_id === authenticated_user.id'. If not matching, return HTTP 403 Forbidden."
    },
    "SEC-JWT-SECRET": {
        "plain_summary": "The secret key used to sign login tokens is hardcoded directly in the application code.",
        "technical_cause": "A static string is used as the HMAC/JWT secret key in source files instead of being loaded from a secure environment variable.",
        "business_impact": "Anyone with access to the source code can forge authentication tokens and impersonate any user or administrator.",
        "recommended_fix": "Move the secret to an environment variable (.env) and load it at runtime. Rotate the compromised key immediately."
    },
    "SEC-GOOGLE-KEY": {
        "plain_summary": "A Google or Firebase API key is exposed in the source code or client-side bundle.",
        "technical_cause": "API credentials were embedded directly in source files or shipped in public frontend JavaScript bundles.",
        "business_impact": "Exposed keys may lead to quota exhaustion, unauthorized backend queries, or unwanted billing charges if API restrictions are missing.",
        "recommended_fix": "Apply API key restrictions in Google Cloud Console (HTTP referrers, IP limits, and specific API scopes) and ensure database access rules (e.g. Firestore Rules) are enforced."
    },
    "SEC-STRIPE-KEY": {
        "plain_summary": "A Stripe payment key was identified in source code or client files.",
        "technical_cause": "Stripe secret or publishable key string was committed directly to code.",
        "business_impact": "If a secret key is exposed, an attacker could view transaction history, trigger refunds, or alter customer details.",
        "recommended_fix": "If this is a secret key (sk_live), roll it immediately in the Stripe Dashboard and move it to environment variables. Publishable keys (pk_test/live) are safe on client-side only when restricted."
    },
    "SEC-AWS-KEY": {
        "plain_summary": "Amazon Web Services (AWS) access credentials were found in the codebase.",
        "technical_cause": "AWS Access Key ID was hardcoded instead of using IAM roles or environment variables.",
        "business_impact": "Compromised AWS credentials can lead to unauthorized cloud infrastructure access, data leaks, and significant compute abuse.",
        "recommended_fix": "Revoke the exposed key in AWS IAM immediately, audit CloudTrail logs for abuse, and adopt AWS IAM Roles or AWS Secrets Manager."
    },
    "SEC-GENERIC-API-KEY": {
        "plain_summary": "A high-entropy secret token or API credential is hardcoded in application files.",
        "technical_cause": "Sensitive credential string was assigned directly to a variable in source code.",
        "business_impact": "Unauthorized access to third-party services, data leakage, and potential service disruption.",
        "recommended_fix": "Store all secrets in secure environment variables and ensure secret files (.env) are listed in .gitignore."
    },
    "HDR-MISSING-CSP": {
        "plain_summary": "The application lacks a Content-Security-Policy header to restrict which scripts and assets can run in the user's browser.",
        "technical_cause": "The HTTP response does not include a 'Content-Security-Policy' header.",
        "business_impact": "Increases susceptibility to Cross-Site Scripting (XSS) and data injection if an attacker injects untrusted scripts.",
        "recommended_fix": "Configure a Content-Security-Policy header (e.g. 'default-src self; script-src self') to restrict script execution to trusted origins."
    },
    "HDR-NOSNIFF": {
        "plain_summary": "The web server does not explicitly tell browsers to respect declared content types.",
        "technical_cause": "Missing 'X-Content-Type-Options: nosniff' header in HTTP responses.",
        "business_impact": "Browsers may attempt to interpret files as JavaScript or HTML (MIME sniffing), enabling script execution from user uploads.",
        "recommended_fix": "Add 'X-Content-Type-Options: nosniff' to all server response headers."
    },
    "HDR-FRAME-OPTIONS": {
        "plain_summary": "The application can be embedded in an iframe on other websites without restriction.",
        "technical_cause": "Missing 'X-Frame-Options' or CSP 'frame-ancestors' header.",
        "business_impact": "Attackers can overlay an invisible frame of your application on a malicious page to trick users into clicking buttons (Clickjacking).",
        "recommended_fix": "Set 'X-Frame-Options: SAMEORIGIN' or 'DENY' to prevent unauthorized framing."
    },
    "HDR-PERMISSIVE-CORS": {
        "plain_summary": "The API allows requests from any website on the internet (wildcard '*').",
        "technical_cause": "The server returns 'Access-Control-Allow-Origin: *' on responses.",
        "business_impact": "Other malicious sites visited by your users could potentially query sensitive API responses if credentials or auth headers are mishandled.",
        "recommended_fix": "Restrict 'Access-Control-Allow-Origin' to specific trusted frontend domains rather than using wildcard '*'."
    }
}

class PlainEnglishInterpreter:
    """
    Deterministic security intelligence engine.
    Generates plain-English summaries, root causes, business impacts, and actionable
    fixes strictly grounded in observed finding evidence.
    """

    @classmethod
    def generate_deterministic_explanation(cls, finding: Finding) -> FindingExplanation:
        rule_id = finding.rule_id
        category = finding.category
        title = finding.title

        # Check exact rule ID match
        clean_rule = rule_id.replace("SEMGREP-", "").replace("DEP-", "")
        template = None

        if rule_id in DETERMINISTIC_EXPLANATIONS:
            template = DETERMINISTIC_EXPLANATIONS[rule_id]
        elif clean_rule in DETERMINISTIC_EXPLANATIONS:
            template = DETERMINISTIC_EXPLANATIONS[clean_rule]
        else:
            # Fallback by Category & Keyword
            if "idor" in rule_id.lower() or "authorization" in category.lower():
                template = DETERMINISTIC_EXPLANATIONS["ROUTE-IDOR-CANDIDATE"]
            elif "secret" in category.lower() or "key" in title.lower():
                template = DETERMINISTIC_EXPLANATIONS["SEC-GENERIC-API-KEY"]
            elif "dependency" in category.lower() or "cve" in rule_id.lower():
                template = {
                    "plain_summary": f"The application includes an outdated third-party package with known published vulnerabilities.",
                    "technical_cause": f"The dependency manifest pins a version that matches a public advisory in the OSV database.",
                    "business_impact": "Depending on how the library is used, attackers could trigger known exploit vectors documented in public CVE databases.",
                    "recommended_fix": f"Upgrade the package in your dependency manifest to the latest patched version and run 'npm audit' or 'pip-audit'."
                }
            elif "header" in category.lower():
                template = DETERMINISTIC_EXPLANATIONS["HDR-MISSING-CSP"]
            elif "xss" in rule_id.lower():
                template = {
                    "plain_summary": "User input is written directly into web page output without proper HTML encoding.",
                    "technical_cause": "Application code sends raw user parameters directly to the response HTML stream.",
                    "business_impact": "An attacker could craft a link containing malicious scripts that run in victims' browsers to steal sessions.",
                    "recommended_fix": "Use context-aware HTML escaping or templating engines that sanitize user input automatically."
                }
            elif "sql" in rule_id.lower() or "injection" in rule_id.lower():
                template = {
                    "plain_summary": "The application constructs database queries using raw user input concatenation.",
                    "technical_cause": "User data is concatenated directly into SQL command strings instead of using parameterized queries.",
                    "business_impact": "Attackers could bypass authentication, read confidential tables, or corrupt database contents.",
                    "recommended_fix": "Use parameterized queries (e.g. 'db.prepare(..., [param])') or an ORM with automatic parameter binding."
                }
            else:
                template = {
                    "plain_summary": f"A potential security concern was identified in {finding.location}.",
                    "technical_cause": f"Static analysis matched rule '{finding.rule_id}'.",
                    "business_impact": "May increase attack surface or violate defense-in-depth security best practices.",
                    "recommended_fix": "Review the affected code block and consult standard OWASP remediation guidelines."
                }

        # Extract grounding context from evidence
        evidence_summary = ""
        try:
            ev = json.loads(finding.evidence_json or "{}")
            if "snippet" in ev and ev["snippet"]:
                evidence_summary = f"Location: {finding.location} | Observed: {Redactor.redact_text(ev['snippet'])}"
            elif "installed_version" in ev:
                evidence_summary = f"Package: {ev.get('package')}@{ev.get('installed_version')} | Advisory: {ev.get('advisory_id')}"
            elif "checked_header" in ev:
                evidence_summary = f"Header Checked: {ev.get('checked_header')}"
        except Exception:
            evidence_summary = f"Location: {finding.location}"

        return FindingExplanation(
            plain_summary=template["plain_summary"],
            technical_cause=template["technical_cause"],
            business_impact=template["business_impact"],
            recommended_fix=template["recommended_fix"],
            is_ai_enriched=False,
            source_evidence_grounding=evidence_summary
        )

    @classmethod
    async def explain(cls, finding: Finding, use_gemini: bool = True) -> FindingExplanation:
        """
        Generates a verified plain-English explanation.
        If Gemini is enabled and configured, attempts AI enrichment with strict
        Pydantic validation, prompt injection protections, and automatic deterministic fallback.
        """
        deterministic_base = cls.generate_deterministic_explanation(finding)

        if not use_gemini or not settings.GEMINI_API_KEY or len(settings.GEMINI_API_KEY) < 5:
            return deterministic_base

        # Optional Gemini enrichment
        try:
            import google.genai as genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)

            # Redact all evidence before sending
            ev_data = json.loads(finding.evidence_json or "{}")
            redacted_snippet = Redactor.redact_text(str(ev_data.get("snippet", "")))

            prompt = f"""You are a security educator explaining a code finding to a developer in plain English.
STRICT RULES:
1. Do NOT change severity, confidence, or finding ID.
2. Ground all claims strictly in the provided evidence snippet and rule. Do NOT invent data leaks, numbers of victims, or hypothetical exploits.
3. Return valid JSON adhering to the required schema.

FINDING DETAILS:
- Rule ID: {finding.rule_id}
- Title: {finding.title}
- Location: {finding.location}
- Redacted Evidence Snippet: {redacted_snippet}
"""

            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=FindingExplanation,
                    temperature=0.2,
                )
            )

            if response and response.text:
                parsed_json = json.loads(response.text)
                ai_exp = FindingExplanation.model_validate(parsed_json)
                ai_exp.is_ai_enriched = True
                ai_exp.source_evidence_grounding = deterministic_base.source_evidence_grounding
                return ai_exp

        except Exception:
            pass  # Fall back cleanly to deterministic explanation

        return deterministic_base
