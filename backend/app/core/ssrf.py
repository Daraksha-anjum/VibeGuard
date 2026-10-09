import socket
import ipaddress
from urllib.parse import urlparse
from app.config import settings

class SSRFGuard:
    """
    Guards against Server-Side Request Forgery by strictly resolving hostnames
    and blocking private, loopback, link-local, and cloud metadata addresses,
    with an explicit allowlist only for the local demo target.
    """

    @classmethod
    def _is_ip_blocked(cls, ip: ipaddress.IPv4Address | ipaddress.IPv6Address, hostname: str, allow_demo_target: bool) -> tuple[bool, str]:
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
            ip = ip.ipv4_mapped

        ip_str = str(ip)
        # Check for cloud metadata addresses (e.g., 169.254.169.254)
        if ip_str in ("169.254.169.254", "fd00:ec2::254"):
            return True, f"Blocked cloud metadata address: {ip_str}"

        if ip.is_loopback:
            if not (allow_demo_target and hostname in settings.DEMO_ALLOWLISTED_HOSTS):
                return True, f"Blocked loopback address: {ip_str}"
            return False, "Allowlisted local loopback."
        elif getattr(ip, "is_unspecified", False):
            return True, f"Blocked unspecified address: {ip_str}"
        elif ip.is_private:
            return True, f"Blocked private network address: {ip_str}"
        elif ip.is_link_local:
            return True, f"Blocked link-local address: {ip_str}"
        elif ip.is_multicast or ip.is_reserved:
            return True, f"Blocked reserved/multicast address: {ip_str}"

        return False, "Safe IP"

    @classmethod
    def is_safe_target(cls, url: str, allow_demo_target: bool = True) -> tuple[bool, str]:
        try:
            parsed = urlparse(url)
            if not parsed.scheme or parsed.scheme not in ["http", "https"]:
                return False, f"Invalid scheme: {parsed.scheme}. Only HTTP/HTTPS permitted."

            hostname = parsed.hostname
            if not hostname:
                return False, "Target URL lacks a valid hostname."

            port = parsed.port or (443 if parsed.scheme == "https" else 80)

            # Check allowlisted demo hostnames first
            if allow_demo_target and hostname in settings.DEMO_ALLOWLISTED_HOSTS:
                return True, "Allowlisted local demo target."

            # Check if hostname is already a direct IP address
            try:
                direct_ip = ipaddress.ip_address(hostname)
                is_blocked, reason = cls._is_ip_blocked(direct_ip, hostname, allow_demo_target)
                if is_blocked:
                    return False, reason
                return True, "Target IP is safe."
            except ValueError:
                pass  # Hostname is a domain name, resolve via DNS

            # Resolve DNS to IP addresses
            try:
                addr_info = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
            except socket.gaierror as e:
                return False, f"DNS resolution failed for host {hostname}: {str(e)}"

            if not addr_info:
                return False, f"Could not resolve IP for host {hostname}"

            for family, _, _, _, sockaddr in addr_info:
                ip_str = sockaddr[0]
                ip = ipaddress.ip_address(ip_str)
                is_blocked, reason = cls._is_ip_blocked(ip, hostname, allow_demo_target)
                if is_blocked:
                    return False, reason

            return True, "Target host is safe."
        except Exception as ex:
            return False, f"SSRF check encountered error: {str(ex)}"
