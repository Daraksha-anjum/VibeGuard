import React, { useState, useEffect } from 'react';

import { ScanSetup } from '../components/ScanSetup';
import { ScoreCard } from '../components/ScoreCard';
import { LiveScanTimeline } from '../components/LiveScanTimeline';
import { FindingCard } from '../components/FindingCard';
import { FindingDetailModal } from '../components/FindingDetailModal';
import { ThemeToggle } from '../components/ThemeToggle';
import {
  fetchHealth,
  createScan,
  runScan,
  getScan,
  getFindings,
  getScore,
  subscribeToScanStream
} from '../api/client';
import { Finding, ScoreBreakdown, HealthStatus } from '../types';
import { ShieldCheck, ShieldAlert, Layers, LayoutDashboard, Folder, Scan, FileWarning, Shield, Settings, ArrowLeft } from 'lucide-react';

interface DashboardProps {
  onNavigateHome: () => void;
}

export function Dashboard({ onNavigateHome }: DashboardProps) {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [activeScanId, setActiveScanId] = useState<number | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [score, setScore] = useState<ScoreBreakdown | null>(null);
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);
  const [currentScanner, setCurrentScanner] = useState<string>('');
  const [scannerProgress, setScannerProgress] = useState<string>('');
  const [logs, setLogs] = useState<string[]>([]);
  const [mode, setMode] = useState<'LIVE' | 'CACHED DEMO' | 'OFFLINE FALLBACK'>('LIVE');
  const [activeTab, setActiveTab] = useState<'overview' | 'projects' | 'scans' | 'findings' | 'passport' | 'settings'>('overview');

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
      setLogs(['Initializing security verification scan...', `Target: ${targetUrl}`]);

      const scan = await createScan(targetUrl, demoMode);
      setActiveScanId(scan.id);

      const unsubscribe = subscribeToScanStream(scan.id, (ev) => {
        if (ev.event === 'scanner_started') {
          setCurrentScanner(ev.data.scanner);
          setScannerProgress(ev.data.progress);
          setLogs(prev => [...prev, `[${ev.data.progress}] Starting ${ev.data.scanner.toUpperCase()} scanner...`]);
        } else if (ev.event === 'finding_found') {
          setLogs(prev => [...prev, `Found ${ev.data.severity.toUpperCase()}: ${ev.data.title}`]);
          getFindings(scan.id).then(setFindings);
        } else if (ev.event === 'score_update') {
          getScore(scan.id).then(setScore);
        } else if (ev.event === 'scan_complete') {
          setIsScanning(false);
          setLogs(prev => [...prev, `Scan completed with ${ev.data.findings_count} findings. Final Score: ${ev.data.final_score}`]);
          getFindings(scan.id).then(setFindings);
          getScore(scan.id).then(setScore);
          unsubscribe();
        }
      });

      await runScan(scan.id);
    } catch (err: any) {
      setIsScanning(false);
      setLogs(prev => [...prev, `Error running scan: ${err.message}`]);
    }
  };

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'projects', label: 'Projects', icon: Folder },
    { id: 'scans', label: 'Scans', icon: Scan },
    { id: 'findings', label: 'Findings', icon: FileWarning },
    { id: 'passport', label: 'Security Passport', icon: Shield },
    { id: 'settings', label: 'Settings', icon: Settings },
  ] as const;

  const criticalFindings = findings.filter(f => f.severity === 'critical').length;
  const highFindings = findings.filter(f => f.severity === 'high').length;
  const mediumFindings = findings.filter(f => f.severity === 'medium').length;

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-surface border-r border-surface-border hidden md:flex flex-col">
        <div className="p-4 border-b border-surface-border flex items-center justify-between">
          <div className="flex items-center text-brand font-bold text-xl cursor-pointer relative" onClick={onNavigateHome}>
            <div className="absolute inset-0 bg-gradient-to-r from-white/10 to-transparent blur-xl rounded-full hidden dark:block w-[200px] -left-2"></div>
            <img src="/logo.png" alt="VibeGuard Logo" className="relative h-16 w-auto object-contain scale-[2.5] origin-left pl-2" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto py-4">
          <nav className="space-y-1 px-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    activeTab === item.id 
                      ? 'bg-brand/10 text-brand' 
                      : 'text-text-muted hover:bg-surface-raised hover:text-text'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>
        <div className="p-4 border-t border-surface-border">
          <button onClick={onNavigateHome} className="flex items-center gap-2 text-sm text-text-muted hover:text-text">
            <ArrowLeft className="w-4 h-4" /> Back to Landing
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="bg-surface border-b border-surface-border h-16 flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold text-text capitalize">{activeTab}</h1>
            {mode !== 'LIVE' && (
              <span className="px-2 py-1 text-xs font-medium rounded-full bg-surface-raised text-text-muted border border-surface-border">
                {mode}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-surface p-4 rounded-xl border border-surface-border flex flex-col justify-between">
                  <span className="text-sm font-medium text-text-muted">Critical</span>
                  <span className="text-3xl font-bold text-confirmed mt-2">{criticalFindings}</span>
                </div>
                <div className="bg-surface p-4 rounded-xl border border-surface-border flex flex-col justify-between">
                  <span className="text-sm font-medium text-text-muted">High</span>
                  <span className="text-3xl font-bold text-likely mt-2">{highFindings}</span>
                </div>
                <div className="bg-surface p-4 rounded-xl border border-surface-border flex flex-col justify-between">
                  <span className="text-sm font-medium text-text-muted">Medium</span>
                  <span className="text-3xl font-bold text-review mt-2">{mediumFindings}</span>
                </div>
                <div className="bg-surface p-4 rounded-xl border border-surface-border flex flex-col justify-between">
                  <span className="text-sm font-medium text-text-muted">Resolved</span>
                  <span className="text-3xl font-bold text-fixed mt-2">0</span>
                </div>
              </div>

              {/* Scan Setup and Score */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2">
                  <ScanSetup onStartScan={handleStartScan} isScanning={isScanning} />
                </div>
                <div>
                  <ScoreCard score={score} />
                </div>
              </div>

              {/* Live Scan Timeline */}
              <LiveScanTimeline
                currentScanner={currentScanner}
                scannerProgress={scannerProgress}
                logs={logs}
                isScanning={isScanning}
              />

              {/* Findings */}
              <div className="bg-surface border border-surface-border rounded-xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Layers className="w-5 h-5 text-brand" />
                    <h3 className="text-base font-bold text-text">Discovered Findings ({findings.length})</h3>
                  </div>
                  <span className="text-xs font-mono text-text-muted">
                    Deterministic verification pending exploit proof
                  </span>
                </div>

                {findings.length === 0 ? (
                  <div className="text-center py-12 text-text-muted font-mono text-sm border border-dashed border-surface-border rounded-lg bg-background/50">
                    {isScanning ? 'Running scanners in real time...' : 'No scan active. Start a new scan to discover findings.'}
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
            </>
          )}

          {activeTab !== 'overview' && (
            <div className="bg-surface border border-surface-border rounded-xl p-12 flex flex-col items-center justify-center text-center">
              <Folder className="w-16 h-16 text-surface-border mb-4" />
              <h3 className="text-lg font-medium text-text mb-2">Not Implemented Yet</h3>
              <p className="text-text-muted max-w-md">
                The {activeTab} view is currently a placeholder for demo purposes.
              </p>
            </div>
          )}
        </main>
      </div>

      <FindingDetailModal
        finding={selectedFinding}
        onClose={() => setSelectedFinding(null)}
      />
    </div>
  );
}
