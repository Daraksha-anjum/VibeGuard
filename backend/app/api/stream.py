import asyncio
import json
from fastapi import APIRouter
from sse_starlette.sse import EventSourceResponse
from app.core.events import event_bus

router = APIRouter(tags=["Stream"])

@router.get("/api/scans/{scan_id}/stream")
async def stream_scan_events(scan_id: int):
    """
    SSE stream providing real-time scan progress, discovered findings,
    exploit execution steps, and score updates.
    """
    queue = event_bus.subscribe(scan_id)

    async def event_generator():
        try:
            # Send initial connected heartbeat
            yield {
                "event": "connected",
                "data": json.dumps({"scan_id": scan_id, "status": "stream_connected"})
            }
            while True:
                # Wait for next event with a periodic heartbeat
                try:
                    message = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield {
                        "event": message.get("event", "message"),
                        "data": json.dumps(message.get("data", {}))
                    }
                except asyncio.TimeoutError:
                    yield {
                        "event": "ping",
                        "data": json.dumps({"type": "heartbeat"})
                    }
        except asyncio.CancelledError:
            pass
        finally:
            event_bus.unsubscribe(scan_id, queue)

    return EventSourceResponse(event_generator())
