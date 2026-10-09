import React, { useState } from 'react';
import { Finding, FindingExplanation, FindingEvidence } from '../types';
import {
  X,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Code2,
  FileCode,
  Briefcase,
  Wrench,
  Info,
  Terminal,
  ExternalLink,
  ShieldCheck,
  Zap,
  HelpCircle
} from 'lucide-react';

interface FindingDetailModalProps {
  finding: Finding | null;
  onClose: () => void;
  onVerifyExploit?: (finding: Finding) => void;
}

export const FindingDetailModal: React.FC<FindingDetailModalProps> = ({
  finding,
  onClose,
  onVerifyExploit
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'technical' | 'evidence'>('overview');

  if (!finding) return null;

  let explanation: FindingExplanation | null = null;
  if (finding.explanation_json) {
    try {
      explanation = JSON.parse(finding.explanation_json);
    } catch {
      explanation = null;
    }
  }

  let evidenceData: FindingEvidence = {};
  let hasEvidence = false;
  if (finding.evidence_json) {
    try {
      evidenceData = JSON.parse(finding.evidence_json);
      hasEvidence = Object.keys(evidenceData).length > 0;
    } catch {
      evidenceData = { raw: finding.evidence_json };
      hasEvidence = true;
    }
  }

  const getSeverityBadge = (sev: string) => {
    switch (sev.toLowerCase()) {
      case 'critical':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'high':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'medium':
        return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
      default:
        return 'bg-slate-700/40 text-slate-300 border-slate-600/40';
    }
  };

  const getConfidenceBadge = (conf: string, status: string) => {
    if (status.toLowerCase() === 'fixed') {
      return (
        <span className="flex items-center gap-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-1 rounded-md text-xs font-mono font-bold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          FIX VERIFIED (REPLAY PASSED)
        </span>
      );
    }
    switch (conf.toLowerCase()) {
      case 'confirmed':
        return (
          <span className="flex items-center gap-1.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2.5 py-1 rounded-md text-xs font-mono font-bold">
            <Zap className="w-3.5 h-3.5 text-rose-400 fill-current" />
            CONFIRMED BY EXPLOIT
          </span>
        );
      case 'likely':
        return (
          <span className="flex items-center gap-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-1 rounded-md text-xs font-mono font-bold">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            LIKELY (SCANNER DETECTED)
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 bg-slate-800 text-slate-300 border border-slate-700 px-2.5 py-1 rounded-md text-xs font-mono">
            <Info className="w-3.5 h-3.5 text-slate-400" />
            NEEDS REVIEW
          </span>
        );
      }
  };

  const getScannerLabel = (scanner: string) => {
    switch (scanner.toLowerCase()) {
      case 'semgrep':
        return { name: 'Semgrep OSS Engine', type: 'Static AST SAST' };
      case 'dependencies':
        return { name: 'OSV.dev Advisory Database', type: 'SCA Supply Chain' };
      case 'headers':
        return { name: 'Passive Header Auditor', type: 'DAST Inspector' };
      case 'secrets':
        return { name: 'High-Entropy Secret Scanner', type: 'Static SAST' };
      case 'routes':
        return { name: 'FastAPI / Flask Route AST Analyzer', type: 'AST Route Inspection' };
      default:
        return { name: scanner, type: 'Security Engine' };
    }
  };

  const scannerMeta = getScannerLabel(finding.scanner);
  const isIdorHero = finding.rule_id === 'ROUTE-IDOR-CANDIDATE';

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-surface border border-surface-border rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-surface-border flex items-center justify-between bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-400">{scannerMeta.name}</span>
                <span className="text-[10px] font-mono text-slate-500">•</span>
                <span className="text-[11px] font-mono text-slate-400">[{finding.rule_id}]</span>
              </div>
              <h3 className="text-base font-bold text-white leading-tight mt-0.5">
                {finding.title}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status and Classification Strip */}
        <div className="px-6 py-3 bg-slate-950/70 border-b border-surface-border flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-md font-mono font-bold uppercase border ${getSeverityBadge(finding.severity)}`}>
              {finding.severity}
            </span>
            {getConfidenceBadge(finding.confidence, finding.status)}
            {finding.cwe && (
              <span className="px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-300 font-mono text-[11px]">
                {finding.cwe}
              </span>
            )}
          </div>

          <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
            <span className="text-slate-500">Location:</span>
            <code className="text-slate-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
              {finding.location}
            </code>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 border-b border-surface-border bg-slate-900/30 flex gap-4 text-xs font-mono">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 border-b-2 font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'overview'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            Plain Summary & Business Impact
          </button>
          <button
            onClick={() => setActiveTab('technical')}
            className={`py-3 border-b-2 font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'technical'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            Technical Cause & Remediation
          </button>
          <button
            onClick={() => setActiveTab('evidence')}
            className={`py-3 border-b-2 font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'evidence'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            Source Evidence & Telemetry
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 text-sm">
          
          {/* TAB 1: OVERVIEW & BUSINESS IMPACT */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Plain English Summary */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2 text-xs font-mono font-bold uppercase tracking-wider text-sky-400">
                  <Info className="w-4 h-4" />
                  Plain-English Summary
                </div>
                <p className="text-slate-200 text-sm leading-relaxed">
                  {explanation?.plain_summary ||
                    'Static or dynamic scanner detected an issue matching this rule pattern.'}
                </p>
              </div>

              {/* Potential Business Impact */}
              <div className="bg-rose-950/20 border border-rose-500/30 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2 text-xs font-mono font-bold uppercase tracking-wider text-rose-400">
                  <AlertTriangle className="w-4 h-4" />
                  Potential Business & User Impact
                </div>
                <p className="text-slate-200 text-sm leading-relaxed">
                  {explanation?.business_impact ||
                    'Potential exposure of sensitive data, unauthorized account modification, or compliance failure.'}
                </p>
              </div>

              {/* Verification Context Box */}
              <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-4 text-xs space-y-2">
                <div className="text-slate-400 font-mono font-bold uppercase tracking-wide flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                  Why is this finding marked as "{finding.confidence.toUpperCase()}"?
                </div>
                <p className="text-slate-300 leading-normal">
                  {finding.status === 'fixed'
                    ? 'This vulnerability was fixed and confirmed safe by an automated replay test reproducing the exact initial exploit path.'
                    : finding.confidence === 'confirmed'
                    ? 'This vulnerability was actively confirmed using a safe deterministic proof-of-concept exploit against the target.'
                    : 'This finding was flagged by static pattern analysis or heuristic route parsing. VibeGuard treats it as a likely candidate until confirmed by active verification.'}
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: TECHNICAL CAUSE & REMEDIATION */}
          {activeTab === 'technical' && (
            <div className="space-y-4">
              {/* Technical Cause */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2 text-xs font-mono font-bold uppercase tracking-wider text-sky-400">
                  <FileCode className="w-4 h-4" />
                  Root Technical Cause
                </div>
                <p className="text-slate-300 text-sm leading-relaxed font-sans">
                  {explanation?.technical_cause ||
                    `Rule ${finding.rule_id} triggered at ${finding.location}.`}
                </p>
              </div>

              {/* Recommended Remediation */}
              <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2 text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
                  <Wrench className="w-4 h-4" />
                  Recommended Remediation
                </div>
                <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line font-sans">
                  {explanation?.recommended_fix ||
                    'Review the code at the indicated location and enforce strict validation or authorization checks.'}
                </p>
              </div>

              {/* Location Reference */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400">Affected File / Endpoint:</span>
                <span className="text-sky-300 font-bold">{finding.location}</span>
              </div>
            </div>
          )}

          {/* TAB 3: SOURCE EVIDENCE & TELEMETRY */}
          {activeTab === 'evidence' && (
            <div className="space-y-4">
              {/* Evidence Overview Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
                <div className="bg-slate-900/80 border border-slate-800 p-2.5 rounded-lg">
                  <span className="text-slate-500 block text-[10px]">SOURCE TOOL</span>
                  <span className="text-slate-200 font-bold">{finding.scanner}</span>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 p-2.5 rounded-lg">
                  <span className="text-slate-500 block text-[10px]">RULE IDENTIFIER</span>
                  <span className="text-slate-200 font-bold">{finding.rule_id}</span>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 p-2.5 rounded-lg col-span-2 sm:col-span-1">
                  <span className="text-slate-500 block text-[10px]">CATEGORY</span>
                  <span className="text-slate-200 font-bold">{finding.category}</span>
                </div>
              </div>

              {/* Code Snippet if Available */}
              {evidenceData.snippet && (
                <div>
                  <div className="text-xs font-mono text-slate-400 mb-1.5 flex items-center justify-between">
                    <span>Source Code Snippet ({finding.location}):</span>
                    {evidenceData.line_start && (
                      <span className="text-slate-500">Lines {evidenceData.line_start} - {evidenceData.line_end || evidenceData.line_start}</span>
                    )}
                  </div>
                  <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 font-mono text-xs text-sky-200 overflow-x-auto leading-relaxed">
                    {evidenceData.snippet}
                  </pre>
                </div>
              )}

              {/* Observed Headers if Available */}
              {evidenceData.observed_headers && (
                <div>
                  <div className="text-xs font-mono text-slate-400 mb-1.5">
                    Observed Server Response Headers:
                  </div>
                  <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 font-mono text-xs text-slate-300 overflow-x-auto">
                    {JSON.stringify(evidenceData.observed_headers, null, 2)}
                  </pre>
                </div>
              )}

              {/* Complete Raw Backend Evidence */}
              <div>
                <div className="text-xs font-mono text-slate-400 mb-1.5 flex items-center justify-between">
                  <span>Raw Evidence Payload:</span>
                  <span className="text-slate-500 text-[10px]">Grounded Backend Data</span>
                </div>
                {hasEvidence ? (
                  <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 font-mono text-xs text-slate-300 overflow-x-auto max-h-60">
                    {JSON.stringify(evidenceData, null, 2)}
                  </pre>
                ) : (
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-500 text-center">
                    No additional raw evidence payload returned by backend for this check.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-surface-border bg-slate-900/60 flex items-center justify-between">
          <div>
            {isIdorHero && finding.confidence === 'likely' && onVerifyExploit ? (
              <button
                onClick={() => {
                  onClose();
                  onVerifyExploit(finding);
                }}
                className="flex items-center gap-1.5 bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold px-4 py-2 rounded-lg text-xs font-mono transition-all shadow-md hover:shadow-rose-500/20"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                VERIFY WITH EXPLOIT PROOF
              </button>
            ) : null}
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-mono font-bold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

