import asyncio
import ssl
import socket
import ipaddress
import urllib.parse
from typing import Dict, Any, List, Tuple
from app.core.ssrf import SSRFGuard
from app.config import settings

class SafeHTTPResponse:
    def __init__(self, status_code: int, headers: Dict[str, str], raw_headers: List[Tuple[str, str]], body: bytes, url: str, ip: str, cert_info: Dict[str, Any] = None):
        self.status_code = status_code
        self.headers = headers
        self.raw_headers = raw_headers
        self.body = body
        self.url = url
        self.ip = ip
        self.cert_info = cert_info or {}

class SafeHTTPClient:
    def __init__(self, allow_demo_target: bool = False, max_redirects: int = 5, timeout: float = 5.0):
        self.allow_demo_target = allow_demo_target
        self.max_redirects = max_redirects
        self.timeout = timeout

    async def _resolve_and_verify(self, hostname: str, port: int) -> str:
        # Pre-resolve and verify to prevent SSRF
        loop = asyncio.get_running_loop()
        try:
            addr_info = await loop.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
        except socket.gaierror as e:
            raise ValueError(f"DNS resolution failed: {e}")
            
        if not addr_info:
            raise ValueError("No IP resolved")
            
        # Verify ALL resolved IPs are safe
        selected_ip = None
        for family, _, _, _, sockaddr in addr_info:
            ip_str = sockaddr[0]
            ip = ipaddress.ip_address(ip_str)
            is_blocked, reason = SSRFGuard._is_ip_blocked(ip, hostname, self.allow_demo_target)
            if is_blocked:
                raise ValueError(f"DNS resolved to blocked IP {ip_str}: {reason}")
            if not selected_ip:
                selected_ip = ip_str
                
        return selected_ip

    async def get(self, url: str) -> SafeHTTPResponse:
        return await self._request("GET", url, redirects_remaining=self.max_redirects)

    async def _request(self, method: str, url: str, redirects_remaining: int) -> SafeHTTPResponse:
        if redirects_remaining < 0:
            raise ValueError("Too many redirects")

        parsed = urllib.parse.urlparse(url)
        if parsed.scheme not in ("http", "https"):
            raise ValueError(f"Unsupported scheme: {parsed.scheme}")

        hostname = parsed.hostname
        if not hostname:
            raise ValueError("Invalid URL: missing hostname")

        port = parsed.port
        if not port:
            port = 443 if parsed.scheme == "https" else 80

        # SSRF Guard Check (Hostname/Allowed Hosts)
        is_safe, msg = SSRFGuard.is_safe_target(url, self.allow_demo_target)
        if not is_safe:
            raise ValueError(f"SSRF blocked: {msg}")

        # Resolve IP
        ip = await self._resolve_and_verify(hostname, port)

        # Set up SSL context if HTTPS
        ssl_ctx = None
        if parsed.scheme == "https":
            ssl_ctx = ssl.create_default_context()
            ssl_ctx.check_hostname = True

        # Connect directly to the verified IP
        try:
            async with asyncio.timeout(self.timeout):
                reader, writer = await asyncio.open_connection(
                    ip, port, ssl=ssl_ctx, server_hostname=hostname if ssl_ctx else None
                )
        except asyncio.TimeoutError:
            raise ValueError("Connection timed out")
        except ssl.SSLError as e:
            raise ValueError(f"TLS/SSL Error: {str(e)}")
        except Exception as e:
            raise ValueError(f"Connection failed: {str(e)}")

        cert_info = {}
        if ssl_ctx:
            # Capture basic cert info
            try:
                cert = writer.get_extra_info('peercert')
                if cert:
                    cert_info['subject'] = dict(x[0] for x in cert.get('subject', ()))
                    cert_info['issuer'] = dict(x[0] for x in cert.get('issuer', ()))
                    cert_info['notAfter'] = cert.get('notAfter')
            except Exception:
                pass

        path = parsed.path or "/"
        if parsed.query:
            path += f"?{parsed.query}"

        # Build HTTP Request
        request = (
            f"{method} {path} HTTP/1.1\r\n"
            f"Host: {hostname}\r\n"
            "User-Agent: VibeGuard-Security-Scanner/1.0\r\n"
            "Accept: */*\r\n"
            "Connection: close\r\n\r\n"
        ).encode('utf-8')

        writer.write(request)
        try:
            await writer.drain()
        except Exception:
            pass

        # Read Response strictly bounded to headers
        try:
            async with asyncio.timeout(self.timeout):
                # By default limit is 64KB, which bounds the headers size automatically.
                try:
                    response_data = await reader.readuntil(b"\r\n\r\n")
                except asyncio.exceptions.LimitOverrunError:
                    raise ValueError("HTTP headers exceeded size limit")
                except asyncio.exceptions.IncompleteReadError as e:
                    response_data = e.partial
        except asyncio.TimeoutError:
            writer.close()
            raise ValueError("Read timed out")

        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass

        if not response_data:
            raise ValueError("Empty response")

        # Parse HTTP Response
        try:
            # We don't read the body for Phase E2 checks, so body is empty.
            body = b""
            headers_data = response_data
            
            # Remove trailing \r\n\r\n if present
            if headers_data.endswith(b"\r\n\r\n"):
                headers_data = headers_data[:-4]

            lines = headers_data.decode('utf-8', errors='ignore').split("\r\n")
            if not lines or not lines[0].strip():
                raise ValueError("Invalid HTTP response")

            status_line = lines[0].split(" ", 2)
            if len(status_line) < 2:
                raise ValueError("Invalid HTTP status line")
            try:
                status_code = int(status_line[1])
            except ValueError:
                raise ValueError("Invalid HTTP status code")

            headers = {}
            raw_headers = []
            for line in lines[1:]:
                if ":" in line:
                    k, v = line.split(":", 1)
                    k_lower = k.strip().lower()
                    v_strip = v.strip()
                    # Store multiple Set-Cookie headers properly, or just keep them all in raw_headers
                    raw_headers.append((k_lower, v_strip))
                    if k_lower in headers:
                        headers[k_lower] += f", {v_strip}"
                    else:
                        headers[k_lower] = v_strip

            resp = SafeHTTPResponse(status_code, headers, raw_headers, body, url, ip, cert_info)

            # Handle redirects securely
            if status_code in (301, 302, 303, 307, 308):
                location = headers.get("location")
                if location:
                    # Resolve relative redirect
                    next_url = urllib.parse.urljoin(url, location)
                    return await self._request(method, next_url, redirects_remaining - 1)

            return resp

        except Exception as e:
            if isinstance(e, ValueError) and "Too many redirects" in str(e):
                raise
            raise ValueError(f"Failed to parse response: {str(e)}")
