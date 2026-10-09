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
        <span className="flex items-center gap-1 text-[11px] font-mono text-text-muted bg-surface-raised px-2 py-0.5 rounded border border-surface-border">
          <Clock className="w-3 h-3" /> Queued
        </span>
      );
    }

    switch (item.status) {
      case 'completed':
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-sev-low-text bg-sev-low-bg px-2 py-0.5 rounded border border-sev-low-border font-semibold">
            <CheckCircle2 className="w-3 h-3" /> Completed ({item.findings_count} found)
          </span>
        );
      case 'skipped':
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-sev-info-text bg-sev-info-bg px-2 py-0.5 rounded border border-sev-info-border" title={item.error || 'Tool skipped'}>
            <AlertCircle className="w-3 h-3" /> Skipped
          </span>
        );
      case 'timeout':
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-sev-high-text bg-sev-high-bg px-2 py-0.5 rounded border border-sev-high-border">
            <Clock className="w-3 h-3" /> Timed Out ({item.duration_ms}ms)
          </span>
        );
      case 'failed':
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-sev-critical-text bg-sev-critical-bg px-2 py-0.5 rounded border border-sev-critical-border" title={item.error || 'Engine failed'}>
            <XCircle className="w-3 h-3" /> Failed
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-[11px] font-mono text-brand bg-brand/10 px-2 py-0.5 rounded border border-brand/30 animate-pulse">
            Running...
          </span>
        );
    }
  };

  return (
    <div className="bg-surface border border-surface-border rounded-xl p-5 shadow-lg mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-brand" />
          <h3 className="text-xs font-bold text-text uppercase font-mono tracking-wider">
            Security Engine Execution Coverage
          </h3>
        </div>
        <span className="text-[11px] font-mono text-text-muted">
          Transparent multi-engine audit status
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {Object.entries(SCANNER_LABELS).map(([key, meta]) => {
          const item = coverage[key];
          return (
            <div
              key={key}
              className="bg-surface-raised border border-surface-border rounded-lg p-3 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <h4 className="text-xs font-bold text-text">{meta.label}</h4>
                  <span className="text-[10px] font-mono text-text-muted uppercase tracking-tight">
                    {meta.type}
                  </span>
                </div>
                {item?.duration_ms ? (
                  <span className="text-[10px] font-mono text-text-muted">{item.duration_ms}ms</span>
                ) : null}
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-surface-border mt-1">
                {getStatusBadge(item)}
                {item?.error && (
                  <div className="group relative">
                    <Info className="w-3.5 h-3.5 text-text-muted cursor-help" />
                    <div className="absolute right-0 bottom-5 hidden group-hover:block w-64 bg-surface border border-surface-border text-text-secondary text-[11px] p-2 rounded shadow-xl z-50 pointer-events-none">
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
