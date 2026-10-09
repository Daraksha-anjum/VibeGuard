import React from 'react';
import { ToolCoverageItem } from '../types';
import { CheckCircle2, AlertCircle, Clock, XCircle, Shield, Info } from 'lucide-react';

interface ScannerCoverageBarProps {
  coverage: Record<string, ToolCoverageItem>;
  isScanning: boolean;
}

const SCANNER_LABELS: Record<string, { label: string; type: string }> = {
  headers: { label: 'Headers & CORS Auditor', type: 'Passive DAST' },
  secrets: { label: 'Entropy & Token Scanner', type: 'Static SAST' },
  dependencies: { label: 'OSV Dependency Engine', type: 'SCA / Supply Chain' },
  routes: { label: 'Router IDOR Analyzer', type: 'AST Discovery' },
  semgrep: { label: 'Semgrep OSS Engine', type: 'Deep SAST' },
  baas: { label: 'BaaS Rules Prober', type: 'Cloud Audit' },
};

export const ScannerCoverageBar: React.FC<ScannerCoverageBarProps> = ({ coverage, isScanning }) => {
  if (Object.keys(coverage).length === 0 && !isScanning) return null;

  const getStatusBadge = (item?: ToolCoverageItem) => {
    if (!item) {
      return (
        <span className="flex items-center gap-1 text-[11px] font-mono text-slate-500 bg-slate-900/50 px-2 py-0.5 rounded border border-slate-800">
          <Clock className="w-3 h-3" /> Queued
        </span>
      );
    }

    switch (item.status) {
      case 'completed':
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30 font-semibold">
            <CheckCircle2 className="w-3 h-3" /> Completed ({item.findings_count} found)
          </span>
        );
      case 'skipped':
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30" title={item.error || 'Tool skipped'}>
            <AlertCircle className="w-3 h-3" /> Skipped
          </span>
        );
      case 'timeout':
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded border border-orange-500/30">
            <Clock className="w-3 h-3" /> Timed Out ({item.duration_ms}ms)
          </span>
        );
      case 'failed':
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/30" title={item.error || 'Engine failed'}>
            <XCircle className="w-3 h-3" /> Failed
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/30 animate-pulse">
            Running...
          </span>
        );
    }
  };

  return (
    <div className="bg-surface border border-surface-border rounded-xl p-5 shadow-lg mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-sky-400" />
          <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider">
            Security Engine Execution Coverage
          </h3>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          Transparent multi-engine audit status
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {Object.entries(SCANNER_LABELS).map(([key, meta]) => {
          const item = coverage[key];
          return (
            <div
              key={key}
              className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-200">{meta.label}</h4>
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-tight">
                    {meta.type}
                  </span>
                </div>
                {item?.duration_ms ? (
                  <span className="text-[10px] font-mono text-slate-400">{item.duration_ms}ms</span>
                ) : null}
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-900">
                {getStatusBadge(item)}
                {item?.error && (
                  <div className="group relative">
                    <Info className="w-3.5 h-3.5 text-slate-500 cursor-help" />
                    <div className="absolute right-0 bottom-5 hidden group-hover:block w-64 bg-slate-900 border border-slate-700 text-slate-300 text-[11px] p-2 rounded shadow-xl z-50 pointer-events-none">
                      {item.error}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
