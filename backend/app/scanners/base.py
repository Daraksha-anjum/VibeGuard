from abc import ABC, abstractmethod
from typing import List
from pathlib import Path
from app.models import Finding

class BaseScanner(ABC):
    """
    Minimal base interface for all deterministic VibeGuard scanners.
    Tools find; deterministic code decides severity and confidence.
    """
    name: str = "base"

    @abstractmethod
    async def scan(self, scan_id: int, target_url: str, repo_dir: Path | None = None) -> List[Finding]:
        """
        Execute deterministic scanner and return list of Finding models with real evidence.
        """
        pass
