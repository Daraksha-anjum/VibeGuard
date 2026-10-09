import os
import shutil
import tempfile
import zipfile
import subprocess
import urllib.parse
from pathlib import Path
from fastapi import UploadFile, HTTPException

MAX_UPLOAD_SIZE = 50 * 1024 * 1024  # 50 MB
MAX_EXTRACTED_SIZE = 150 * 1024 * 1024  # 150 MB
MAX_FILE_COUNT = 5000

class SafeRepoIngester:
    @staticmethod
    def _is_safe_git_url(url: str) -> bool:
        try:
            parsed = urllib.parse.urlparse(url)
            if parsed.scheme not in ("http", "https"):
                return False
            # Block obvious local networks
            hostname = parsed.hostname or ""
            blocked_hosts = ["localhost", "127.0.0.1", "::1", "169.254.169.254", "0.0.0.0"]
            if hostname in blocked_hosts or hostname.endswith(".local") or hostname.startswith("10.") or hostname.startswith("192.168."):
                return False
            return True
        except Exception:
            return False

    @staticmethod
    def ingest_git(url: str) -> Path:
        if not SafeRepoIngester._is_safe_git_url(url):
            raise HTTPException(status_code=400, detail="Invalid or unsafe Git URL. Only public HTTPS URLs are allowed.")
            
        temp_dir = Path(tempfile.mkdtemp(prefix="vibeguard_git_"))
        
        try:
            # We use --depth 1 for speed and security, --no-tags, and do not execute anything.
            # Using subprocess.run with timeout to prevent hanging.
            process = subprocess.run(
                ["git", "clone", "--depth", "1", "--no-tags", "--", url, str(temp_dir)],
                capture_output=True,
                text=True,
                timeout=60
            )
            if process.returncode != 0:
                shutil.rmtree(temp_dir, ignore_errors=True)
                raise HTTPException(status_code=400, detail=f"Git clone failed: {process.stderr}")
        except subprocess.TimeoutExpired:
            shutil.rmtree(temp_dir, ignore_errors=True)
            raise HTTPException(status_code=400, detail="Git clone timed out.")
        except Exception as e:
            shutil.rmtree(temp_dir, ignore_errors=True)
            raise HTTPException(status_code=500, detail=f"Error cloning repository: {e}")
            
        return temp_dir

    @staticmethod
    def ingest_zip(upload_file: UploadFile) -> Path:
        temp_dir = Path(tempfile.mkdtemp(prefix="vibeguard_zip_"))
        zip_path = temp_dir / "uploaded.zip"
        
        try:
            # Save uploaded zip
            size = 0
            with open(zip_path, "wb") as f:
                while chunk := upload_file.file.read(8192):
                    size += len(chunk)
                    if size > MAX_UPLOAD_SIZE:
                        raise HTTPException(status_code=413, detail="ZIP archive exceeds maximum upload size (50 MB).")
                    f.write(chunk)
                    
            if not zipfile.is_zipfile(zip_path):
                raise HTTPException(status_code=400, detail="Uploaded file is not a valid ZIP archive.")
                
            extract_dir = temp_dir / "source"
            extract_dir.mkdir()
            
            # Extract safely
            extracted_size = 0
            file_count = 0
            
            with zipfile.ZipFile(zip_path, 'r') as zf:
                for member in zf.infolist():
                    # Security checks
                    if member.filename.startswith("/") or member.filename.startswith("\\") or ".." in member.filename:
                        raise HTTPException(status_code=400, detail="Invalid path in ZIP archive (path traversal detected).")
                    
                    # Size checks
                    extracted_size += member.file_size
                    file_count += 1
                    
                    if extracted_size > MAX_EXTRACTED_SIZE:
                        raise HTTPException(status_code=413, detail="Extracted contents exceed maximum size (150 MB).")
                    if file_count > MAX_FILE_COUNT:
                        raise HTTPException(status_code=413, detail="Too many files in ZIP archive (max 5000).")
                        
                    zf.extract(member, extract_dir)
                    
            # Remove zip file to save space
            zip_path.unlink()
            return extract_dir
            
        except HTTPException:
            shutil.rmtree(temp_dir, ignore_errors=True)
            raise
        except Exception as e:
            shutil.rmtree(temp_dir, ignore_errors=True)
            raise HTTPException(status_code=400, detail=f"Error extracting ZIP: {str(e)}")
