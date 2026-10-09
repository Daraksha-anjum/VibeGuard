import pytest
import os
import shutil
import zipfile
import tempfile
from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app
from app.core.repo_ingester import SafeRepoIngester

client = TestClient(app)

def test_safe_git_url_validation():
    # Valid
    assert SafeRepoIngester._is_safe_git_url("https://github.com/Nexora/test.git") == True
    assert SafeRepoIngester._is_safe_git_url("http://gitlab.com/repo.git") == True
    
    # Invalid Scheme
    assert SafeRepoIngester._is_safe_git_url("ssh://git@github.com/repo.git") == False
    assert SafeRepoIngester._is_safe_git_url("file:///etc/passwd") == False
    
    # Blocked hosts
    assert SafeRepoIngester._is_safe_git_url("https://localhost/repo.git") == False
    assert SafeRepoIngester._is_safe_git_url("https://127.0.0.1/repo.git") == False
    assert SafeRepoIngester._is_safe_git_url("https://169.254.169.254/metadata") == False
    assert SafeRepoIngester._is_safe_git_url("https://10.0.0.1/internal") == False

def test_zip_ingestion_path_traversal():
    # Create a malicious zip in memory/temp file
    with tempfile.NamedTemporaryFile(delete=False, suffix=".zip") as tf:
        zip_path = tf.name
        
    try:
        with zipfile.ZipFile(zip_path, 'w') as zf:
            zf.writestr("../outside_dir/file.txt", "malicious content")
            
        with open(zip_path, 'rb') as f:
            response = client.post("/api/repos/ingest-zip", files={"file": ("malicious.zip", f, "application/zip")})
            
        assert response.status_code == 400
        assert "path traversal" in response.json()["detail"].lower()
    finally:
        os.remove(zip_path)

def test_zip_ingestion_absolute_path():
    with tempfile.NamedTemporaryFile(delete=False, suffix=".zip") as tf:
        zip_path = tf.name
        
    try:
        with zipfile.ZipFile(zip_path, 'w') as zf:
            zf.writestr("/etc/passwd", "fake content")
            
        with open(zip_path, 'rb') as f:
            response = client.post("/api/repos/ingest-zip", files={"file": ("malicious.zip", f, "application/zip")})
            
        assert response.status_code == 400
        assert "path traversal" in response.json()["detail"].lower()
    finally:
        os.remove(zip_path)

def test_zip_ingestion_valid():
    with tempfile.NamedTemporaryFile(delete=False, suffix=".zip") as tf:
        zip_path = tf.name
        
    try:
        with zipfile.ZipFile(zip_path, 'w') as zf:
            zf.writestr("safe_dir/file.txt", "safe content")
            
        with open(zip_path, 'rb') as f:
            response = client.post("/api/repos/ingest-zip", files={"file": ("safe.zip", f, "application/zip")})
            
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "running"
        assert data["demo_mode"] == False
        
        # Verify cleanup of the temp directory happens eventually (handled by background task)
        # TestClient runs background tasks immediately, so it should be deleted.
        repo_ref = data["repo_ref"]
        assert not os.path.exists(repo_ref)
        
    finally:
        os.remove(zip_path)

def test_git_ingest_endpoint_invalid_url():
    response = client.post("/api/repos/ingest-git", data={"target_url": "file:///etc/shadow"})
    assert response.status_code == 400
    assert "unsafe git url" in response.json()["detail"].lower()

