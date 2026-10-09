import React, { useState, useEffect } from 'react';
import { SecurityPassportCard } from '../components/SecurityPassportCard';
import { API_BASE } from '../api/client';
import { Loader2, AlertCircle, ShieldAlert, ArrowLeft, Download, Printer, Copy } from 'lucide-react';

interface SecurityPassportsPageProps {
  onBack: () => void;
}

export const SecurityPassportsPage: React.FC<SecurityPassportsPageProps> = ({ onBack }) => {
  const [passports, setPassports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPassport, setSelectedPassport] = useState<any | null>(null);

  useEffect(() => {
    fetchPassports();
  }, []);

  const fetchPassports = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/passports`);
      if (!res.ok) throw new Error('Failed to fetch passports');
      const data = await res.json();
      setPassports(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const [fullViewFindings, setFullViewFindings] = useState<any[]>([]);
  const [loadingFindings, setLoadingFindings] = useState(false);

  useEffect(() => {
    if (selectedPassport) {
      setLoadingFindings(true);
      fetch(`${API_BASE}/api/scans/${selectedPassport.scan_id}/findings`)
        .then(res => res.json())
        .then(data => setFullViewFindings(data))
        .catch(err => console.error("Error fetching findings for passport", err))
        .finally(() => setLoadingFindings(false));
    }
  }, [selectedPassport]);

  if (selectedPassport) {
    let toolCoverage: Record<string, any> = {};
    try {
      const cov = JSON.parse(selectedPassport.coverage_json);
      toolCoverage = cov.tool_coverage || {};
    } catch (e) {}

    const completedScanners = Object.entries(toolCoverage).filter(([k, v]) => v.status === 'completed');
    const incompleteScanners = Object.entries(toolCoverage).filter(([k, v]) => v.status !== 'completed');

    const exploits = fullViewFindings.filter(f => f.is_exploit_proven);
    const nonExploits = fullViewFindings.filter(f => !f.is_exploit_proven && ['critical', 'high', 'medium', 'low'].includes(f.severity));

    return (
      <div className="p-4 lg:p-8 space-y-6 max-w-6xl mx-auto print:p-0 print:m-0">
        <div className="flex items-center justify-between print:hidden">
          <button 
            onClick={() => setSelectedPassport(null)}
            className="flex items-center gap-2 text-text-muted hover:text-text transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Passports
          </button>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-surface border border-surface-border rounded-lg text-text hover:bg-surface-raised transition-colors"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button 
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#embed/passport/${selectedPassport.reference_id}`);
                alert("Link copied!");
              }}
              className="flex items-center gap-2 px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand-hover transition-colors"
            >
              <Copy className="w-4 h-4" />
              Copy Link
            </button>
          </div>
        </div>

        <div className="flex justify-center mt-8 print:mt-0 print:block print:w-[10.5in] print:h-[6.5in] print:mx-auto w-full" id="passport-capture-area">
          <SecurityPassportCard passport={selectedPassport} fullSize={true} />
        </div>
        
        <div className="mt-8 space-y-8 print:hidden border-t border-surface-border pt-8">
          
          <div>
            <h3 className="text-lg font-bold text-text mb-4">Assessment Verification Details</h3>
            <p className="text-sm text-text-muted mb-6">
              This document verifies the automated findings identified by VibeGuard. It does not guarantee absence of other vulnerabilities.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <div className="bg-surface border border-surface-border rounded-xl p-5 shadow-sm">
              <h4 className="font-bold text-text flex items-center gap-2 mb-4">
                <span className="w-2 h-2 rounded-full bg-brand"></span>
                CHECKS COMPLETED
              </h4>
              {completedScanners.length === 0 ? (
                <p className="text-sm text-text-muted">No scanners completed successfully.</p>
              ) : (
                <ul className="space-y-3">
                  {completedScanners.map(([scanner, data]) => (
                    <li key={scanner} className="text-sm flex justify-between items-center border-b border-surface-border pb-2 last:border-0">
                      <span className="capitalize font-medium text-text">{scanner.replace('_', ' ')}</span>
                      <span className="text-xs text-text-muted bg-surface-raised px-2 py-0.5 rounded-full">{data.findings_count} findings</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-surface border border-surface-border rounded-xl p-5 shadow-sm">
              <h4 className="font-bold text-text flex items-center gap-2 mb-4">
                <span className="w-2 h-2 rounded-full bg-sev-high-text"></span>
                ISSUES REQUIRING ATTENTION
              </h4>
              {loadingFindings ? (
                <Loader2 className="w-5 h-5 text-text-muted animate-spin" />
              ) : fullViewFindings.length === 0 ? (
                <p className="text-sm text-text-muted">No issues discovered.</p>
              ) : (
                <div className="space-y-4">
                  {exploits.length > 0 && (
                    <div className="bg-sev-critical-bg/20 border border-sev-critical-border p-3 rounded-lg">
                      <p className="text-xs font-bold text-sev-critical-text uppercase tracking-widest mb-2">Confirmed Exploits ({exploits.length})</p>
                      <ul className="space-y-1 text-sm text-sev-critical-text">
                        {exploits.map(f => <li key={f.id} className="truncate">• {f.title}</li>)}
                      </ul>
                    </div>
                  )}
                  {nonExploits.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-text-muted uppercase tracking-widest mb-2">Likely / Observations ({nonExploits.length})</p>
                      <ul className="space-y-1 text-sm text-text-muted">
                        {nonExploits.slice(0, 4).map(f => <li key={f.id} className="truncate">• {f.title}</li>)}
                        {nonExploits.length > 4 && <li className="italic text-xs mt-1">+ {nonExploits.length - 4} more</li>}
                      </ul>
                    </div>
                  )}
                  <button 
                    onClick={onBack}
                    className="text-brand text-xs font-medium hover:underline flex items-center gap-1 mt-2"
                  >
                    View all findings in Dashboard <ArrowLeft className="w-3 h-3 rotate-180" />
                  </button>
                </div>
              )}
            </div>

            <div className="bg-surface border border-surface-border rounded-xl p-5 shadow-sm">
              <h4 className="font-bold text-text flex items-center gap-2 mb-4">
                <span className="w-2 h-2 rounded-full bg-sev-info-border"></span>
                NOT VERIFIED / INCOMPLETE
              </h4>
              {incompleteScanners.length === 0 ? (
                <p className="text-sm text-text-muted">All applicable checks were executed successfully.</p>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-text-muted leading-relaxed mb-3">
                    The application may still have untested weaknesses in areas that were skipped or failed execution.
                  </p>
                  <ul className="space-y-2">
                    {incompleteScanners.map(([scanner, data]) => (
                      <li key={scanner} className="text-sm flex flex-col border-b border-surface-border pb-2 last:border-0">
                        <div className="flex justify-between items-center mb-1">
                          <span className="capitalize font-medium text-text">{scanner.replace('_', ' ')}</span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${data.status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-surface-border text-text-muted'}`}>{data.status}</span>
                        </div>
                        {data.error && <span className="text-[10px] text-sev-critical-text line-clamp-2">{data.error}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">Security Passports</h1>
          <p className="text-text-muted mt-1">Official snapshots of completed security assessments.</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="w-8 h-8 animate-spin text-brand" />
        </div>
      ) : error ? (
        <div className="bg-sev-critical-bg border border-sev-critical-border text-sev-critical-text p-4 rounded-lg flex items-center gap-3">
          <AlertCircle className="w-5 h-5" />
          <p>{error}</p>
        </div>
      ) : passports.length === 0 ? (
        <div className="bg-surface border border-surface-border rounded-xl p-12 text-center flex flex-col items-center gap-4">
          <ShieldAlert className="w-12 h-12 text-text-muted opacity-50" />
          <div>
            <h3 className="text-lg font-bold text-text mb-1">No Passports Found</h3>
            <p className="text-sm text-text-muted">Complete a scan to automatically generate your first Security Passport.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 lg:gap-12 w-full">
          {passports.map(p => (
            <div key={p.id} className="flex flex-col gap-3">
              <SecurityPassportCard 
                passport={p} 
                onClick={() => setSelectedPassport(p)} 
              />
              <div className="flex items-center justify-between px-2">
                <button 
                  onClick={() => setSelectedPassport(p)}
                  className="text-xs font-bold text-brand hover:underline"
                >
                  View Details
                </button>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#embed/passport/${p.reference_id}`);
                      alert("Link copied!");
                    }}
                    className="text-text-muted hover:text-text transition-colors flex items-center gap-1 text-xs"
                    title="Copy Reference Link"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Link
                  </button>
                  <button 
                    onClick={() => {
                      setSelectedPassport(p);
                      setTimeout(() => window.print(), 100);
                    }}
                    className="text-text-muted hover:text-text transition-colors flex items-center gap-1 text-xs"
                    title="Download/Print"
                  >
                    <Download className="w-3.5 h-3.5" /> Export
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
