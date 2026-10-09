import { Scan, Finding, ScoreBreakdown, HealthStatus } from '../types';

export const API_BASE = 'http://localhost:8000';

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

export async function createGitScan(targetUrl: string): Promise<Scan> {
  const formData = new FormData();
  formData.append('target_url', targetUrl);
  const res = await fetch(`${API_BASE}/api/repos/ingest-git`, {
    method: 'POST',
    body: formData
  });
  return res.json();
}

export async function createZipScan(file: File): Promise<Scan> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/api/repos/ingest-zip`, {
    method: 'POST',
    body: formData
  });
  return res.json();
}

export async function runScan(scanId: number): Promise<Scan> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}/run`, {
    method: 'POST'
  });
  if (!res.ok) {
    throw new Error(`Failed to run scan: ${res.statusText}`);
  }
  return res.json();
}

export async function getScan(scanId: number): Promise<Scan> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}`);
  if (!res.ok) {
    throw new Error(`Failed to get scan: ${res.statusText}`);
  }
  return res.json();
}

export async function getFindings(scanId: number): Promise<Finding[]> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}/findings`);
  if (!res.ok) {
    throw new Error(`Failed to fetch findings: ${res.statusText}`);
  }
  return res.json();
}

export async function getScore(scanId: number): Promise<ScoreBreakdown> {
  const res = await fetch(`${API_BASE}/api/scans/${scanId}/score`);
  if (!res.ok) {
    throw new Error(`Failed to fetch score: ${res.statusText}`);
  }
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
