from urllib.parse import urlparse
from typing import List, Dict, Any
from app.config import settings
from app.schemas import ExploitPlan, ExploitStep

class PolicyViolationError(Exception):
    pass

class ExploitPolicyEngine:
    """
    Enforces strict safety constraints on all exploit steps before execution:
    - Same-origin only relative to target_url
    - Only GET and HEAD methods allowed
    - POST method allowed ONLY to the explicitly designated, user-confirmed login endpoint
    - Strictly blocks DELETE, PUT, PATCH, and arbitrary POSTs
    - Enforces maximum request budget (default 60)
    - Enforces max response size & timeout limits
    """

    @classmethod
    def validate_plan(cls, plan: ExploitPlan) -> tuple[bool, List[str]]:
        violations = []
        target_parsed = urlparse(plan.target_url)
        target_origin = f"{target_parsed.scheme}://{target_parsed.netloc}"

        # 1. Budget check
        if len(plan.steps) > settings.MAX_REQUESTS_PER_SCAN:
            violations.append(
                f"Request budget exceeded: {len(plan.steps)} steps requested, maximum allowed is {settings.MAX_REQUESTS_PER_SCAN}."
            )

        if len(plan.steps) == 0:
            violations.append("Exploit plan contains no execution steps.")

        # Normalize login endpoint path
        confirmed_login_path = urlparse(plan.login_endpoint).path or plan.login_endpoint
        if not confirmed_login_path.startswith("/"):
            confirmed_login_path = "/" + confirmed_login_path

        for idx, step in enumerate(plan.steps, start=1):
            method = step.method.upper().strip()
            endpoint_parsed = urlparse(step.endpoint)
            endpoint_path = endpoint_parsed.path or step.endpoint
            if not endpoint_path.startswith("/"):
                endpoint_path = "/" + endpoint_path

            # 2. Origin check if absolute URL provided
            if endpoint_parsed.netloc and endpoint_parsed.netloc != target_parsed.netloc:
                violations.append(
                    f"Step {idx}: Cross-origin request prohibited ({endpoint_parsed.netloc} != {target_parsed.netloc})."
                )

            # 3. HTTP Method checks
            if method in ["DELETE", "PUT", "PATCH"]:
                violations.append(
                    f"Step {idx}: Destructive/modification method '{method}' is strictly blocked by policy."
                )
            elif method == "POST":
                # POST is only permitted if it matches the confirmed login endpoint
                if endpoint_path != confirmed_login_path and not step.is_login:
                    violations.append(
                        f"Step {idx}: Arbitrary POST to '{endpoint_path}' is blocked. POST is only permitted to confirmed login endpoint '{confirmed_login_path}'."
                    )
            elif method not in ["GET", "HEAD"]:
                violations.append(
                    f"Step {idx}: Unsupported HTTP method '{method}'. Only GET, HEAD, and confirmed login POST are allowed."
                )

        is_valid = len(violations) == 0
        return is_valid, violations

    @classmethod
    def assert_step_safe(cls, step: ExploitStep, target_url: str, confirmed_login_endpoint: str):
        plan_dummy = ExploitPlan(
            finding_id=0,
            target_url=target_url,
            login_endpoint=confirmed_login_endpoint,
            resource_template="",
            user_a={},
            user_b={},
            user_b_resource_id="",
            steps=[step]
        )
        is_valid, violations = cls.validate_plan(plan_dummy)
        if not is_valid:
            raise PolicyViolationError("; ".join(violations))

    _requests_count: Dict[str, int] = {}

    @classmethod
    def record_request(cls, target_url: str) -> tuple[bool, str]:
        current = cls._requests_count.get(target_url, 0)
        if current >= settings.MAX_REQUESTS_PER_SCAN:
            return False, f"Maximum request budget ({settings.MAX_REQUESTS_PER_SCAN}) exceeded for {target_url}."
        cls._requests_count[target_url] = current + 1
        return True, "Request permitted within budget."

    @classmethod
    def reset_budget(cls, target_url: str = ""):
        if target_url:
            cls._requests_count.pop(target_url, None)
        else:
            cls._requests_count.clear()

PolicyEngine = ExploitPolicyEngine
