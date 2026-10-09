# VibeGuard 🛡️

> **Evidence-first security verification for AI-built applications.**  
> *Built for NEXORA 2026 — Cybersecurity & Digital Trust Track.*

---

## 📌 The Core Differentiator

Most security tools stop at reporting potential vulnerabilities as unconfirmed static alerts. **VibeGuard** executes the complete defensive verification lifecycle:

```
DETECT ➔ PROVE ➔ FIX ➔ REPLAY ➔ VERIFY
```

1. **DETECT:** Deterministic static, secret, header, and dependency scanners flag candidate vulnerabilities.
2. **PROVE:** Proposes a safe, read-only exploit plan (GET/HEAD + confirmed login POST only) requiring explicit human approval.
3. **FIX:** Generates an authorization fix patch.
4. **REPLAY:** Replays the **exact same exploit plan** against the patched application.
5. **VERIFY:** Proves the vulnerability is eliminated (*200 OK with victim data ➔ 403 Forbidden*), deterministically updates the security posture score, and issues a tamper-evident, HMAC-signed **Security Passport**.

---

## 🚀 Quick Start (1-Command Launcher)

```powershell
# Run all services (Demo Target + Backend + Frontend)
python scripts/run_demo.py
```

- **Frontend UI:** [http://localhost:5173](http://localhost:5173)
- **Backend Swagger API:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Demo Target:** [http://localhost:5001](http://localhost:5001)
- **Health Telemetry:** [http://localhost:8000/health](http://localhost:8000/health)

---

## 🧪 Running Automated Tests

```powershell
python -m pytest backend/tests/test_policy_and_ssrf.py backend/tests/test_scanners.py -v
```

---

## 🔒 Safety & Ethical Guardrails

- **Ownership Verification:** Active verification requires domain ownership proof (`/.well-known/vibeguard.txt` or `<meta name="vibeguard-verify">`).
- **Strict SSRF Guard:** Resolves hostnames and strictly blocks cloud metadata (`169.254.169.254`), private IP ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), and loopback addresses (with pre-allowlist for the bundled local demo target only).
- **Exploit Policy Engine:** Strictly prohibits destructive verbs (`DELETE`, `PUT`, `PATCH`, and arbitrary `POST`). Only `GET`, `HEAD`, and `POST` to the user-confirmed login endpoint are permitted. Enforces a 60-request budget.
- **Redaction Engine:** Automatically redacts JWTs, Bearer tokens, emails, and sensitive keys from all logs and UI views.

---

## 📂 Project Architecture

```
vibeguard/
├── backend/                  # FastAPI + SQLModel + SQLite backend
│   ├── app/
│   │   ├── api/              # Scans, stream, health, exploits, patches, passport
│   │   ├── core/             # SSRF guard, ownership, policy engine, scoring, redaction
│   │   ├── scanners/         # Deterministic secrets, dependencies, headers, routes
│   │   └── models.py         # Persistent SQLModel tables
│   └── tests/                # Comprehensive Pytest test suites
├── frontend/                 # React 18 + TypeScript + Vite + Tailwind CSS console
├── demo-target/
│   ├── vulnerable/           # Canonical, pristine vulnerable demo application
│   ├── working/              # Isolated working instance for live patching & replay
│   └── patches/              # Reference IDOR authorization patch
├── scripts/
│   ├── run_demo.py           # 1-click startup
│   └── reset_demo.py         # Instant pristine demo state reset
└── README.md
```
