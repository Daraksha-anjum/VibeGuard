import pytest
import json
from pathlib import Path
from unittest.mock import patch, MagicMock
import subprocess

from app.scanners.semgrep_adapter import SemgrepAdapter

SAMPLE_SEMGREP_JSON = """{
  "version": "1.180.0",
  "results": [
    {
      "check_id": "javascript.express.security.audit.xss.direct-response-write",
      "path": "server.js",
      "start": { "line": 84, "col": 7, "offset": 2400 },
      "end": { "line": 84, "col": 45, "offset": 2438 },
      "extra": {
        "message": "User-controlled data in direct response write may cause XSS.",
        "severity": "ERROR",
        "lines": "res.send('<h1>Hello ' + req.query.name + '</h1>');",
        "metadata": {
          "cwe": ["CWE-79: Improper Neutralization of Input During Web Page Generation"],
          "confidence": "HIGH",
          "category": "security"
        }
      }
    },
    {
      "check_id": "javascript.lang.security.audit.detect-non-literal-fs-filename",
      "path": "routes/files.js",
      "start": { "line": 12, "col": 5, "offset": 320 },
      "end": { "line": 12, "col": 30, "offset": 345 },
      "extra": {
        "message": "Found non-literal file path in fs call; possible path traversal.",
        "severity": "WARNING",
        "lines": "fs.readFileSync(userPath);",
        "metadata": {
          "cwe": ["CWE-22: Improper Limitation of a Pathname to a Restricted Directory"],
          "confidence": "MEDIUM"
        }
      }
    }
  ],
  "errors": []
}"""

def test_parse_valid_semgrep_json():
    adapter = SemgrepAdapter()
    findings, status, err = adapter.parse_semgrep_json(SAMPLE_SEMGREP_JSON, scan_id=10)

    assert status == "completed"
    assert err is None
    assert len(findings) == 2

    # Check finding 1 (ERROR -> high severity)
    f1 = findings[0]
    assert f1.rule_id == "SEMGREP-javascript.express.security.audit.xss.direct-response-write"
    assert f1.severity == "high"
    assert f1.confidence == "likely"
    assert f1.location == "server.js:84"
    assert f1.cwe == "CWE-79: Improper Neutralization of Input During Web Page Generation"
    assert f1.category == "Injection"

    ev1 = json.loads(f1.evidence_json)
    assert ev1["source_tool"] == "Semgrep OSS"
    assert ev1["line_start"] == 84
    assert "res.send" in ev1["snippet"]

    # Check finding 2 (WARNING -> medium severity)
    f2 = findings[1]
    assert f2.severity == "medium"
    assert f2.location == "routes/files.js:12"
    assert f2.cwe == "CWE-22: Improper Limitation of a Pathname to a Restricted Directory"

def test_parse_malformed_semgrep_json():
    adapter = SemgrepAdapter()
    findings, status, err = adapter.parse_semgrep_json("NOT_JSON_OUTPUT_ERROR", scan_id=10)

    assert status == "failed"
    assert len(findings) == 0
    assert "Malformed JSON" in err

def test_parse_empty_semgrep_json():
    adapter = SemgrepAdapter()
    findings, status, err = adapter.parse_semgrep_json("", scan_id=10)

    assert status == "failed"
    assert len(findings) == 0
    assert "Empty output" in err

@pytest.mark.asyncio
async def test_semgrep_missing_executable():
    adapter = SemgrepAdapter()
    with patch.object(SemgrepAdapter, "find_executable", return_value=None):
        findings, status, err = await adapter.scan_with_status(scan_id=10, repo_dir=Path("."))
        assert status == "skipped"
        assert len(findings) == 0
        assert "not installed" in err

@pytest.mark.asyncio
async def test_semgrep_timeout_handling():
    import asyncio
    adapter = SemgrepAdapter(timeout_seconds=0.01)
    
    mock_proc = MagicMock()
    mock_proc.communicate = MagicMock()
    mock_proc.kill = MagicMock()
    
    async def mock_wait():
        pass
    mock_proc.wait = mock_wait
    
    async def mock_create_subprocess_exec(*args, **kwargs):
        return mock_proc
        
    async def mock_wait_for(*args, **kwargs):
        raise asyncio.TimeoutError()
        
    with patch.object(SemgrepAdapter, "find_executable", return_value="fake_semgrep"), \
         patch("asyncio.create_subprocess_exec", side_effect=mock_create_subprocess_exec), \
         patch("asyncio.wait_for", side_effect=mock_wait_for):
        findings, status, err = await adapter.scan_with_status(scan_id=10, repo_dir=Path("."))
        assert status == "timeout"
        assert len(findings) == 0
        assert "timed out" in err
