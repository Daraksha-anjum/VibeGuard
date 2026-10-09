# Vibe Notes — Demo Target Security Audit Reference

This application is intentionally configured with realistic vulnerabilities commonly found in vibe-coded / AI-generated MVPs:

### 1. Hero Vulnerability: Insecure Direct Object Reference (IDOR / BOLA)
- **Location:** `GET /api/notes/:id` in `server.js`
- **Vulnerability:** The server validates authentication but completely omits authorization comparison (`note.owner_id === userSession.userId`).
- **Hero Verification:** User A (Alice, ID 1) can fetch Note ID 2 belonging to User B (Bob, ID 2), retrieving the confidential marker: `BOB_SECRET_NOTE_NEXORA_2026`.
- **Remediation:** Verify that `note.owner_id === userSession.userId`. If not matching, return `403 Forbidden`.

### 2. Hardcoded Frontend Fake Secrets
- **Location:** `public/app.js`
- **Findings:** Hardcoded Google / Firebase API key and Stripe publishable test key.

### 3. Outdated Dependencies (OSV.dev Tracked)
- **Location:** `package.json`
- **Findings:** `minimist@1.2.5` (CVE-2021-44906 / Prototype Pollution) and `jsonwebtoken@8.5.1`.

### 4. Missing Security Headers
- **Location:** HTTP response headers
- **Findings:** Missing `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, and `X-Frame-Options`.

### 5. Overly Permissive CORS
- **Location:** HTTP response headers
- **Findings:** `Access-Control-Allow-Origin: *` across all endpoints without credentials restriction.
