import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { ScanSetup } from './components/ScanSetup';
import { ScoreCard } from './components/ScoreCard';
import { ScannerCoverageBar } from './components/ScannerCoverageBar';
import { LiveScanTimeline } from './components/LiveScanTimeline';
import { FindingCard } from './components/FindingCard';
import { FindingDetailModal } from './components/FindingDetailModal';
import {
  fetchHealth,
  createScan,
  runScan,
  getScan,
  getFindings,
  getScore,
  subscribeToScanStream
} from './api/client';
import { Finding, ScoreBreakdown, HealthStatus, ToolCoverageItem } from './types';
import { ShieldCheck, ShieldAlert, Layers } from 'lucide-react';

export function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [activeScanId, setActiveScanId] = useState<number | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [score, setScore] = useState<ScoreBreakdown | null>(null);
  const [toolCoverage, setToolCoverage] = useState<Record<string, ToolCoverageItem>>({});
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);
  const [currentScanner, setCurrentScanner] = useState<string>('');
  const [scannerProgress, setScannerProgress] = useState<string>('');
  const [logs, setLogs] = useState<string[]>([]);
  const [mode, setMode] = useState<'LIVE' | 'CACHED DEMO' | 'OFFLINE FALLBACK'>('LIVE');

  // Fetch initial health on load
  useEffect(() => {
    fetchHealth()
      .then(h => {
        setHealth(h);
        if (h.cache_mode) setMode('CACHED DEMO');
      })
      .catch(() => setMode('OFFLINE FALLBACK'));
  }, []);

  const handleStartScan = async (targetUrl: string, demoMode: boolean) => {
    try {
      setIsScanning(true);
      setFindings([]);
      setToolCoverage({});
      setLogs(['Initializing security verification scan...', `Target: ${targetUrl}`]);

      // 1. Create Scan
      const scan = await createScan(targetUrl, demoMode);
      setActiveScanId(scan.id);

      // 2. Subscribe to Real-Time SSE Stream
      const unsubscribe = subscribeToScanStream(scan.id, (ev) => {
        if (ev.event === 'scanner_started') {
          setCurrentScanner(ev.data.scanner);
          setScannerProgress(ev.data.progress);
          setToolCoverage(prev => ({
            ...prev,
            [ev.data.scanner]: {
              status: 'running',
              findings_count: 0,
              duration_ms: 0
            }
          }));
          setLogs(prev => [...prev, `[${ev.data.progress}] Starting ${ev.data.scanner.toUpperCase()} scanner...`]);
        } else if (ev.event === 'tool_status_update') {
          setToolCoverage(prev => ({
            ...prev,
            [ev.data.scanner]: {
              status: ev.data.status,
              findings_count: ev.data.findings_count,
              duration_ms: ev.data.duration_ms,
              error: ev.data.error
            }
          }));
        } else if (ev.event === 'scanner_error') {
          setToolCoverage(prev => ({
            ...prev,
            [ev.data.scanner]: {
              status: 'failed',
              findings_count: 0,
              duration_ms: 0,
              error: ev.data.error
            }
          }));
          setLogs(prev => [...prev, `[ERROR] ${ev.data.scanner.toUpperCase()} scanner error: ${ev.data.error}`]);
        } else if (ev.event === 'finding_found') {
          setLogs(prev => [...prev, `Found ${ev.data.severity.toUpperCase()}: ${ev.data.title}`]);
          // Refresh findings
          getFindings(scan.id).then(setFindings);
        } else if (ev.event === 'score_update') {
          getScore(scan.id).then(setScore);
        } else if (ev.event === 'scan_complete') {
          setIsScanning(false);
          if (ev.data.tool_coverage) {
            setToolCoverage(ev.data.tool_coverage);
          }
          setLogs(prev => [...prev, `Scan completed with ${ev.data.findings_count} findings. Final Score: ${ev.data.final_score}`]);
          getFindings(scan.id).then(setFindings);
          getScore(scan.id).then(setScore);
          unsubscribe();
        }
      });

      // 3. Trigger Scan Execution
      await runScan(scan.id);
    } catch (err: any) {
      setIsScanning(false);
      setLogs(prev => [...prev, `Error running scan: ${err.message}`]);
    }
  };

  return (
    <div className="min-h-screen bg-background text-slate-100 flex flex-col">
      <Header health={health} mode={mode} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 space-y-6">
        {/* Top Section: Target Setup & Score */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <ScanSetup onStartScan={handleStartScan} isScanning={isScanning} />
          </div>
          <div>
            <ScoreCard score={score} />
          </div>
        </div>

        {/* Security Engine Execution Coverage */}
        <ScannerCoverageBar coverage={toolCoverage} isScanning={isScanning} />

        {/* Live Telemetry Stream */}
        <LiveScanTimeline
          currentScanner={currentScanner}
          scannerProgress={scannerProgress}
          logs={logs}
          isScanning={isScanning}
        />

        {/* Findings List */}
        <div className="bg-surface border border-surface-border rounded-xl p-6 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-sky-400" />
              <h3 className="text-base font-bold text-white">Discovered Findings ({findings.length})</h3>
            </div>
            <span className="text-xs font-mono text-slate-400">
              Deterministic verification pending exploit proof
            </span>
          </div>

          {findings.length === 0 ? (
            <div className="text-center py-12 text-slate-500 font-mono text-sm border border-dashed border-slate-800 rounded-lg">
              {isScanning ? 'Running scanners in real time...' : 'No scan active. Click "RUN DEMO SCAN" above to start verification.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {findings.map(finding => (
                <FindingCard
                  key={finding.id}
                  finding={finding}
                  onSelect={setSelectedFinding}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Detail Modal */}
      <FindingDetailModal
        finding={selectedFinding}
        onClose={() => setSelectedFinding(null)}
      />
    </div>
  );
}
