import React, { useState, useEffect } from 'react';

import { ScanSetup } from '../components/ScanSetup';
import { ScoreCard } from '../components/ScoreCard';
import { LiveScanTimeline } from '../components/LiveScanTimeline';
import { FindingCard } from '../components/FindingCard';
import { FindingDetailModal } from '../components/FindingDetailModal';
import { ScannerCoverageBar } from '../components/ScannerCoverageBar';
import { ThemeToggle } from '../components/ThemeToggle';
import { SecurityPassportsPage } from './SecurityPassportsPage';
import { PassportGenerationPanel } from '../components/PassportGenerationPanel';
import {
  fetchHealth,
  createScan,
  createGitScan,
  createZipScan,
  runScan,
  getScan,
  getFindings,
  getScore,
  subscribeToScanStream,
  API_BASE
} from '../api/client';
import { Finding, ScoreBreakdown, HealthStatus, ToolCoverageItem } from '../types';
import { ShieldCheck, ShieldAlert, Layers, LayoutDashboard, Folder, Scan, FileWarning, Shield, Settings, ArrowLeft, Menu, Download, Badge, LogOut, UserCircle } from 'lucide-react';

interface DashboardProps {
  onNavigateHome: () => void;
  demoUser?: string | null;
  onLogout?: () => void;
}

export function Dashboard({ onNavigateHome, demoUser, onLogout }: DashboardProps) {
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
  const [activeTab, setActiveTab] = useState<'overview' | 'new-scan' | 'history' | 'findings' | 'reports' | 'settings' | 'passports'>('overview');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [readyPassportId, setReadyPassportId] = useState<string | null>(null);
  const [scanTargetUrl, setScanTargetUrl] = useState<string>('');

  useEffect(() => {
    fetchHealth()
      .then(h => {
        setHealth(h);
        if (h.cache_mode) setMode('CACHED DEMO');
      })
      .catch(() => setMode('OFFLINE FALLBACK'));
  }, []);

  const handleStartScan = async (targetUrl: string, targetType: 'demo' | 'url' | 'git' | 'zip', file?: File) => {
    try {
      setIsScanning(true);
      setReadyPassportId(null);
      setScanTargetUrl(targetUrl);
      setFindings([]);
      setToolCoverage({});
      setLogs(['Initializing security verification scan...', `Target: ${targetUrl}`]);
      
      let scan;
      if (targetType === 'git') {
        scan = await createGitScan(targetUrl);
      } else if (targetType === 'zip') {
        if (!file) throw new Error("File required for ZIP scan");
        scan = await createZipScan(file);
      } else {
        scan = await createScan(targetUrl, targetType === 'demo');
      }

      setActiveScanId(scan.id);
      setActiveTab('overview');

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
          getFindings(scan.id).then(setFindings).catch(err => console.error("Findings err:", err));
        } else if (ev.event === 'score_update') {
          getScore(scan.id).then(setScore).catch(err => {
            console.error("Score err:", err);
            setScore(null);
          });
        } else if (ev.event === 'scan_complete') {
          setIsScanning(false);
          if (ev.data.tool_coverage) {
            setToolCoverage(ev.data.tool_coverage);
          }
          setLogs(prev => [...prev, `Scan completed with ${ev.data.findings_count} findings. Final Score: ${ev.data.final_score}`]);
          getFindings(scan.id).then(setFindings).catch(err => console.error("Findings err:", err));
          getScore(scan.id).then(setScore).catch(err => {
            console.error("Score err:", err);
            setScore(null);
          });
          unsubscribe();
        } else if (ev.event === 'passport_ready') {
          setReadyPassportId(ev.data.passport_id);
          setLogs(prev => [...prev, `[PASSPORT] Security Passport generated successfully.`]);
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
    { id: 'new-scan', label: 'New Scan', icon: Scan },
    { id: 'history', label: 'Scan History', icon: Folder },
    { id: 'findings', label: 'All Findings', icon: FileWarning },
    { id: 'reports', label: 'Reports', icon: Shield },
    { id: 'passports', label: 'Security Passports', icon: Badge },
    { id: 'settings', label: 'Settings', icon: Settings },
  ] as const;

  const criticalFindings = findings.filter(f => f.severity === 'critical').length;
  const highFindings = findings.filter(f => f.severity === 'high').length;
  const mediumFindings = findings.filter(f => f.severity === 'medium').length;

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      
      <PassportGenerationPanel 
        isScanning={isScanning}
        targetUrl={scanTargetUrl}
        readyPassportId={readyPassportId}
        score={score}
        scannerProgress={scannerProgress}
        onViewPassport={() => setActiveTab('passports')}
        onViewAllPassports={() => setActiveTab('passports')}
      />

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-surface border-r border-surface-border flex flex-col z-50 transform transition-transform duration-300 md:relative md:translate-x-0 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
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
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsMobileMenuOpen(false);
                  }}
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
        <div className="p-4 border-t border-surface-border flex flex-col gap-4">
          <button onClick={onNavigateHome} className="flex items-center gap-2 text-sm text-text-muted hover:text-text">
            <ArrowLeft className="w-4 h-4" /> Back to Landing
          </button>
          
          {demoUser && (
            <div className="sm:hidden pt-4 border-t border-surface-border">
              <div className="flex items-center gap-2 text-sm text-text-muted mb-4 truncate">
                <UserCircle className="w-4 h-4 text-brand shrink-0" />
                <span className="truncate">{demoUser}</span>
              </div>
              <button 
                onClick={onLogout}
                className="flex items-center gap-2 text-sm font-medium text-red-500 hover:text-red-600 transition-colors w-full"
              >
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="bg-surface border-b border-surface-border h-16 flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <button className="md:hidden text-text-muted hover:text-text" onClick={() => setIsMobileMenuOpen(true)}>
              <Menu className="w-6 h-6" />
            </button>
            <h1 className="text-xl font-semibold text-text capitalize">{navItems.find(i => i.id === activeTab)?.label || activeTab}</h1>
            {mode !== 'LIVE' && (
              <span className="px-2 py-1 text-xs font-medium rounded-full bg-surface-raised text-text-muted border border-surface-border">
                {mode}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            {demoUser && (
              <div className="flex items-center gap-3 ml-2 pl-4 border-l border-surface-border hidden sm:flex">
                <div className="flex items-center gap-2 text-sm text-text-muted bg-surface-raised px-3 py-1.5 rounded-full border border-surface-border">
                  <UserCircle className="w-4 h-4 text-brand" />
                  <span className="truncate max-w-[150px] lg:max-w-xs">{demoUser}</span>
                </div>
                <button 
                  onClick={onLogout}
                  className="text-text-muted hover:text-red-500 transition-colors p-2 rounded-full hover:bg-surface-raised border border-transparent"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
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
                  <span className="text-3xl font-bold text-sev-critical-text mt-2">{criticalFindings}</span>
                </div>
                <div className="bg-surface p-4 rounded-xl border border-surface-border flex flex-col justify-between">
                  <span className="text-sm font-medium text-text-muted">High</span>
                  <span className="text-3xl font-bold text-sev-high-text mt-2">{highFindings}</span>
                </div>
                <div className="bg-surface p-4 rounded-xl border border-surface-border flex flex-col justify-between">
                  <span className="text-sm font-medium text-text-muted">Medium</span>
                  <span className="text-3xl font-bold text-sev-medium-text mt-2">{mediumFindings}</span>
                </div>
                <div className="bg-surface p-4 rounded-xl border border-surface-border flex flex-col justify-between">
                  <span className="text-sm font-medium text-text-muted">Resolved</span>
                  <span className="text-3xl font-bold text-sev-low-text mt-2">0</span>
                </div>
              </div>

              {/* Score and empty state */}
              {activeScanId ? (
                <>
                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                    <div className="xl:col-span-1">
                      <ScoreCard score={score} isScanning={isScanning} />
                    </div>
                    <div className="xl:col-span-2">
                      <ScannerCoverageBar coverage={toolCoverage} isScanning={isScanning} />
                    </div>
                  </div>
                </>
              ) : (
                <div className="bg-surface border border-surface-border rounded-xl p-8 text-center flex flex-col items-center gap-4">
                  <ShieldAlert className="w-12 h-12 text-brand" />
                  <div>
                    <h3 className="text-lg font-bold text-text mb-1">No Active Scan</h3>
                    <p className="text-sm text-text-muted mb-4">Start a new scan to assess your application's security posture.</p>
                    <button onClick={() => setActiveTab('new-scan')} className="bg-brand text-white px-4 py-2 rounded font-medium hover:bg-brand-hover transition-colors">Start Scan</button>
                  </div>
                </div>
              )}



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

          {activeTab === 'new-scan' && (
            <ScanSetup onStartScan={handleStartScan} isScanning={isScanning} />
          )}

          {activeTab === 'passports' && (
            <SecurityPassportsPage onBack={() => setActiveTab('overview')} />
          )}

          {activeTab === 'reports' && (
            <div className="bg-surface border border-surface-border rounded-xl p-8">
              <h3 className="text-lg font-bold text-text mb-4">Export Scan Reports</h3>
              {!activeScanId ? (
                <p className="text-text-muted">Complete a scan to generate a report.</p>
              ) : isScanning ? (
                <p className="text-text-muted">Scan is currently running. Reports will be available upon completion.</p>
              ) : (
                <div className="flex flex-col sm:flex-row gap-4">
                  <a href={`${API_BASE}/api/reports/${activeScanId}?format=json`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 bg-surface-raised border border-surface-border hover:bg-surface-border text-text px-4 py-2 rounded font-medium transition-colors">
                    <Download className="w-4 h-4" /> Export JSON
                  </a>
                  <a href={`${API_BASE}/api/reports/${activeScanId}?format=html`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded font-medium transition-colors">
                    <Download className="w-4 h-4" /> Download HTML Report
                  </a>
                </div>
              )}
            </div>
          )}

          {['history', 'findings', 'settings'].includes(activeTab) && (
            <div className="bg-surface border border-surface-border rounded-xl p-12 flex flex-col items-center justify-center text-center">
              <Folder className="w-16 h-16 text-surface-border mb-4" />
              <h3 className="text-lg font-medium text-text mb-2">Not Implemented Yet</h3>
              <p className="text-text-muted max-w-md">
                The {navItems.find(i => i.id === activeTab)?.label} view is currently a placeholder.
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
