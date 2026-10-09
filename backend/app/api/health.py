from fastapi import APIRouter, Depends
from sqlmodel import Session, select
import httpx
from datetime import datetime, timezone
from app.db import get_session
from app.config import settings
from app.schemas import HealthResponse

router = APIRouter(tags=["Health"])

@router.get("/health", response_model=HealthResponse)
async def get_health_status(session: Session = Depends(get_session)):
    # 1. DB check
    db_status = "ok"
    try:
        session.exec(select(1)).first()
    except Exception as e:
        db_status = f"error: {str(e)}"

    # 2. Demo target check
    demo_target_status = "offline"
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.get(f"{settings.DEMO_TARGET_URL}/health")
            if resp.status_code == 200:
                demo_target_status = "online"
            else:
                demo_target_status = f"http_{resp.status_code}"
    except Exception:
        demo_target_status = "offline (not running)"

    # 3. LLM check
    llm_available = bool(settings.GEMINI_API_KEY and len(settings.GEMINI_API_KEY) > 5)

    return HealthResponse(
        status="healthy" if db_status == "ok" else "degraded",
        backend="online",
        database=db_status,
        demo_target=demo_target_status,
        llm_available=llm_available,
        cache_mode=settings.DEMO_USE_CACHE,
        timestamp=datetime.now(timezone.utc)
    )
