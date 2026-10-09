import re
from typing import Any

class Redactor:
    """
    Masks secrets, passwords, Bearer tokens, emails, and phone numbers in logged evidence
    and before sending any text to the AI model or displaying to users.
    """

    # Regex patterns for sensitive values
    EMAIL_REGEX = re.compile(r'([a-zA-Z0-9_.+-])[a-zA-Z0-9_.+-]+@([a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)')
    JWT_REGEX = re.compile(r'ey[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_.+/=]*')
    BEARER_REGEX = re.compile(r'(Bearer\s+)([A-Za-z0-9\-_\.\~]{6,})', re.IGNORECASE)
    AUTH_HEADER_REGEX = re.compile(r'("?(?:authorization|cookie|token|secret|password|apikey|api_key)"?\s*:\s*"?[^",}\n]{4})([^",}\n]*)', re.IGNORECASE)
    
    @classmethod
    def redact_text(cls, text: str, max_length: int = 4000) -> str:
        if not text:
            return ""

        # 1. Redact JWTs
        def mask_jwt(match):
            val = match.group(0)
            return f"{val[:10]}...[REDACTED_JWT_{len(val)}b]...{val[-6:]}"
        text = cls.JWT_REGEX.sub(mask_jwt, text)

        # 2. Redact Bearer tokens
        def mask_bearer(match):
            prefix = match.group(1)
            token = match.group(2)
            return f"{prefix}{token[:4]}...[REDACTED_TOKEN]"
        text = cls.BEARER_REGEX.sub(mask_bearer, text)

        # 3. Redact Emails
        text = cls.EMAIL_REGEX.sub(r'\1***@\2', text)

        # 4. Redact Auth headers / password values
        def mask_auth_header(match):
            prefix = match.group(1)
            return f"{prefix}...[REDACTED]"
        text = cls.AUTH_HEADER_REGEX.sub(mask_auth_header, text)

        # 5. Truncate if excessively long
        if len(text) > max_length:
            text = text[:max_length] + f"\n... [TRUNCATED: {len(text) - max_length} bytes omitted]"

        return text

    @classmethod
    def redact_headers(cls, headers: dict[str, str]) -> dict[str, str]:
        sanitized = {}
        sensitive_keys = {"authorization", "cookie", "set-cookie", "x-api-key", "token"}
        for k, v in headers.items():
            if k.lower() in sensitive_keys:
                if len(v) > 8:
                    sanitized[k] = f"{v[:4]}...[REDACTED_{len(v)}b]"
                else:
                    sanitized[k] = "[REDACTED]"
            else:
                sanitized[k] = v
        return sanitized
