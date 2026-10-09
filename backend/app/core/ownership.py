import httpx
from urllib.parse import urljoin, urlparse
from app.config import settings

class OwnershipVerifier:
    """
    Verifies that the user controls the target domain before active exploit verification.
    Methods:
    1. Bundled localhost demo target (pre-allowlisted)
    2. /.well-known/vibeguard.txt
    3. <meta name="vibeguard-verify" content="...">
    """

    @staticmethod
    async def verify_ownership(target_url: str, expected_token: str = "vibeguard-authorized") -> tuple[bool, str]:
        parsed = urlparse(target_url)
        hostname = parsed.hostname

        # Allowlisted demo target
        if hostname in settings.DEMO_ALLOWLISTED_HOSTS:
            return True, "Pre-allowlisted bundled local demo target."

        try:
            async with httpx.AsyncClient(timeout=5.0, follow_redirects=False) as client:
                # Check 1: /.well-known/vibeguard.txt
                well_known_url = urljoin(target_url, "/.well-known/vibeguard.txt")
                try:
                    res = await client.get(well_known_url)
                    if res.status_code == 200 and expected_token in res.text:
                        return True, "Ownership verified via /.well-known/vibeguard.txt"
                except Exception:
                    pass

                # Check 2: HTML meta tag on homepage
                try:
                    res = await client.get(target_url)
                    if res.status_code == 200:
                        text = res.text.lower()
                        if 'name="vibeguard-verify"' in text or "name='vibeguard-verify'" in text:
                            return True, "Ownership verified via <meta name='vibeguard-verify'> tag."
                except Exception:
                    pass

            return False, "Ownership verification failed: no valid /.well-known/vibeguard.txt or meta tag found."
        except Exception as ex:
            return False, f"Ownership verification error: {str(ex)}"
