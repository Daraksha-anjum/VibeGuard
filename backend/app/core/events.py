import asyncio
import json
from typing import Dict, Set, Any
from datetime import datetime, timezone

class EventBus:
    """
    In-memory async event broker for Server-Sent Events (SSE).
    Subscribers listen to specific scan_ids.
    """

    def __init__(self):
        self._listeners: Dict[int, Set[asyncio.Queue]] = {}

    def subscribe(self, scan_id: int) -> asyncio.Queue:
        queue = asyncio.Queue()
        if scan_id not in self._listeners:
            self._listeners[scan_id] = set()
        self._listeners[scan_id].add(queue)
        return queue

    def unsubscribe(self, scan_id: int, queue: asyncio.Queue):
        if scan_id in self._listeners:
            self._listeners[scan_id].discard(queue)
            if not self._listeners[scan_id]:
                del self._listeners[scan_id]

    async def publish(self, scan_id: int, event_type: str, data: Dict[str, Any]):
        message = {
            "event": event_type,
            "data": data,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        if scan_id in self._listeners:
            for queue in list(self._listeners[scan_id]):
                await queue.put(message)

event_bus = EventBus()
