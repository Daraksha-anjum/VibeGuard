import pytest
import asyncio
import socket
import ssl
import json
from unittest.mock import patch, MagicMock, AsyncMock

from app.core.safe_http import SafeHTTPClient, SafeHTTPResponse, SSRFGuard
from app.scanners.headers import HeaderScanner
from app.models import Finding

@pytest.fixture
def mock_dns():
    with patch('asyncio.get_running_loop') as mock_loop:
        loop_instance = MagicMock()
        mock_loop.return_value = loop_instance
        
        # Default mock returns a safe IP
        async def mock_getaddrinfo(host, port, *args, **kwargs):
            if host == "localhost" or host == "127.0.0.1":
                return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", port))]
            if host == "private.internal":
                return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("10.0.0.5", port))]
            if host == "rebinding.com":
                # Returns safe then unsafe
                return [
                    (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", port)),
                    (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("192.168.1.1", port))
                ]
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", port))]
            
        loop_instance.getaddrinfo = mock_getaddrinfo
        yield loop_instance

@pytest.fixture
def mock_socket():
    with patch('asyncio.open_connection') as mock_open:
        reader = AsyncMock()
        writer = MagicMock()
        
        # Default mock response
        reader.readuntil = AsyncMock(return_value=b"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n")
        writer.get_extra_info.return_value = {}
        writer.drain = AsyncMock()
        writer.wait_closed = AsyncMock()
        
        mock_open.return_value = (reader, writer)
        yield mock_open, reader, writer

@pytest.mark.asyncio
async def test_safe_http_client_valid_request(mock_dns, mock_socket):
    client = SafeHTTPClient()
    resp = await client.get("https://example.com")
    assert resp.status_code == 200
    assert resp.ip == "93.184.216.34"

@pytest.mark.asyncio
async def test_safe_http_client_blocks_localhost(mock_dns, mock_socket):
    client = SafeHTTPClient(allow_demo_target=False)
    with pytest.raises(ValueError, match="SSRF blocked"):
        await client.get("http://127.0.0.1")

@pytest.mark.asyncio
async def test_safe_http_client_allows_demo_target(mock_dns, mock_socket):
    client = SafeHTTPClient(allow_demo_target=True)
    resp = await client.get("http://localhost:5001")
    assert resp.status_code == 200
    assert resp.ip == "127.0.0.1"

@pytest.mark.asyncio
async def test_safe_http_client_blocks_dns_rebinding(mock_dns, mock_socket):
    client = SafeHTTPClient(allow_demo_target=False)
    with pytest.raises(ValueError, match="DNS resolved to blocked IP"):
        await client.get("http://rebinding.com")

@pytest.mark.asyncio
async def test_safe_http_client_redirect_downgrade(mock_dns, mock_socket):
    # Setup mock to return a redirect to HTTP
    mock_open, reader, writer = mock_socket
    reader.readuntil.side_effect = [
        b"HTTP/1.1 301 Moved Permanently\r\nLocation: http://example.com/unencrypted\r\n\r\n",
        b"HTTP/1.1 200 OK\r\n\r\n"
    ]
    
    client = SafeHTTPClient()
    resp = await client.get("https://example.com")
    assert resp.status_code == 200
    assert resp.url == "http://example.com/unencrypted"

@pytest.mark.asyncio
async def test_safe_http_client_redirect_limit(mock_dns, mock_socket):
    mock_open, reader, writer = mock_socket
    reader.readuntil.return_value = b"HTTP/1.1 301 Moved\r\nLocation: https://example.com/loop\r\n\r\n"
    
    client = SafeHTTPClient(max_redirects=2)
    with pytest.raises(ValueError, match="Too many redirects"):
        await client.get("https://example.com")

@pytest.mark.asyncio
async def test_header_scanner_missing_csp(mock_dns, mock_socket):
    scanner = HeaderScanner()
    findings = await scanner.scan(1, "https://example.com")
    
    csp_finding = next((f for f in findings if f.rule_id == "HDR-MISSING-CSP"), None)
    assert csp_finding is not None
    assert csp_finding.severity == "medium"

@pytest.mark.asyncio
async def test_header_scanner_cookie_security(mock_dns, mock_socket):
    mock_open, reader, writer = mock_socket
    reader.readuntil.return_value = b"HTTP/1.1 200 OK\r\nSet-Cookie: session=123\r\n\r\n"
    
    scanner = HeaderScanner()
    findings = await scanner.scan(1, "https://example.com")
    
    cookie_finding = next((f for f in findings if f.rule_id == "HDR-INSECURE-COOKIE"), None)
    assert cookie_finding is not None
    assert cookie_finding.confidence == "likely"
    assert "Secure" in json.loads(cookie_finding.evidence_json)["missing_attributes"]

@pytest.mark.asyncio
async def test_header_scanner_https_downgrade(mock_dns, mock_socket):
    mock_open, reader, writer = mock_socket
    reader.readuntil.side_effect = [
        b"HTTP/1.1 301 Moved\r\nLocation: http://example.com\r\n\r\n",
        b"HTTP/1.1 200 OK\r\n\r\n"
    ]
    
    scanner = HeaderScanner()
    findings = await scanner.scan(1, "https://example.com")
    
    downgrade = next((f for f in findings if f.rule_id == "NET-HTTPS-DOWNGRADE"), None)
    assert downgrade is not None
    assert downgrade.severity == "high"

@pytest.mark.asyncio
async def test_header_scanner_tls_error(mock_dns, mock_socket):
    mock_open, reader, writer = mock_socket
    mock_open.side_effect = ssl.SSLError("CERT_INVALID")
    
    scanner = HeaderScanner()
    findings = await scanner.scan(1, "https://example.com")
    
    tls_error = next((f for f in findings if f.rule_id == "NET-CONNECTION-FAILED"), None)
    assert tls_error is not None
    assert "295" in tls_error.cwe

@pytest.mark.asyncio
async def test_header_scanner_server_error(mock_dns, mock_socket):
    mock_open, reader, writer = mock_socket
    reader.readuntil.return_value = b"HTTP/1.1 500 Internal Server Error\r\n\r\n"
    
    scanner = HeaderScanner()
    findings = await scanner.scan(1, "https://example.com")
    
    server_error = next((f for f in findings if f.rule_id == "NET-SERVER-ERROR"), None)
    assert server_error is not None

@pytest.mark.asyncio
async def test_safe_http_client_oversized_headers(mock_dns, mock_socket):
    mock_open, reader, writer = mock_socket
    reader.readuntil.side_effect = asyncio.exceptions.LimitOverrunError("Headers too large", 65536)
    
    client = SafeHTTPClient()
    with pytest.raises(ValueError, match="HTTP headers exceeded size limit"):
        await client.get("https://example.com")

@pytest.mark.asyncio
async def test_safe_http_client_premature_close(mock_dns, mock_socket):
    mock_open, reader, writer = mock_socket
    reader.readuntil.side_effect = asyncio.exceptions.IncompleteReadError(b"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n", None)
    
    client = SafeHTTPClient()
    # It should still parse it and not crash
    resp = await client.get("https://example.com")
    assert resp.status_code == 200
    assert "content-type" in resp.headers

@pytest.mark.asyncio
async def test_ssrfguard_ipv4_mapped(mock_dns):
    # Test our new SSRF ipv4-mapped check
    is_safe, msg = SSRFGuard.is_safe_target("http://[::ffff:127.0.0.1]", False)
    assert not is_safe
    assert "loopback" in msg.lower() or "blocked" in msg.lower()

    is_safe, msg = SSRFGuard.is_safe_target("http://[::ffff:169.254.169.254]", False)
    assert not is_safe
    assert "metadata" in msg.lower() or "blocked" in msg.lower()

    is_safe, msg = SSRFGuard.is_safe_target("http://0.0.0.0", False)
    assert not is_safe
    assert "unspecified" in msg.lower() or "blocked" in msg.lower()
