import { Scan, Finding, ScoreBreakdown, HealthStatus } from '../types';

const API_BASE = 'http://localhost:8000';

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch(`${API_BASE}/health`);
  return res.json();
}

export async function createScan(targetUrl: string, demoMode: boolean = true): Promise<Scan> {
  const res = await fetch(`${API_BASE}/api/scans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_url: targetUrl, demo_mode: demoMode })
  });
  return res.json();
}

export async function runScan(scanId: number): Promise<Scan> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}/run`, {
    method: 'POST'
  });
  return res.json();
}

export async function getScan(scanId: number): Promise<Scan> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}`);
  return res.json();
}

export async function getFindings(scanId: number): Promise<Finding[]> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}/findings`);
  return res.json();
}

export async function getScore(scanId: number): Promise<ScoreBreakdown> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}/score`);
  return res.json();
}

export function subscribeToScanStream(scanId: number, onEvent: (ev: { event: string; data: any }) => void): () => void {
  const eventSource = new EventSource(`${API_BASE}/api/scans/${scanId}/stream`);

  eventSource.onmessage = (e) => {
    try {
      const parsed = JSON.parse(e.data);
      onEvent({ event: 'message', data: parsed });
    } catch {
      onEvent({ event: 'message', data: e.data });
    }
  };

  const customEvents = [
    'connected',
    'scanner_started',
    'tool_status_update',
    'scanner_error',
    'finding_found',
    'score_update',
    'scan_complete',
    'ping'
  ];
  customEvents.forEach(eventName => {
    eventSource.addEventListener(eventName, (e: any) => {
      try {
        const parsed = JSON.parse(e.data);
        onEvent({ event: eventName, data: parsed });
      } catch {
        onEvent({ event: eventName, data: e.data });
      }
    });
  });

  return () => {
    eventSource.close();
  };
}
