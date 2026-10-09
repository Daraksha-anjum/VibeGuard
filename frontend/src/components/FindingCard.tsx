import React from 'react';
import { Finding, FindingExplanation } from '../types';
import { AlertCircle, AlertTriangle, CheckCircle, Info, ChevronRight, Zap, ShieldCheck } from 'lucide-react';

interface FindingCardProps {
  finding: Finding;
  onSelect: (finding: Finding) => void;
  onVerifyExploit?: (finding: Finding) => void;
}

export const FindingCard: React.FC<FindingCardProps> = ({ finding, onSelect, onVerifyExploit }) => {
  let explanation: FindingExplanation | null = null;
  if (finding.explanation_json) {
    try {
      explanation = JSON.parse(finding.explanation_json);
    } catch {}
  }

  const getSeverityBadge = (sev: string) => {
    switch (sev.toLowerCase()) {
      case 'critical':
        return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      case 'high':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'medium':
        return 'bg-sky-500/20 text-sky-400 border-sky-500/30';
      default:
        return 'bg-slate-700/40 text-slate-300 border-slate-600/40';
    }
  };

  const getConfidenceBadge = (conf: string, status: string) => {
    if (status.toLowerCase() === 'fixed') {
      return (
        <span className="flex items-center gap-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded text-[11px] font-mono font-bold">
          <CheckCircle className="w-3 h-3" /> FIX VERIFIED
        </span>
      );
    }
    switch (conf.toLowerCase()) {
      case 'confirmed':
        return (
          <span className="flex items-center gap-1 bg-rose-500/20 text-rose-400 border border-rose-500/40 px-2 py-0.5 rounded text-[11px] font-mono font-bold">
            <AlertCircle className="w-3 h-3" /> CONFIRMED EXPLOIT
          </span>
        );
      case 'likely':
        return (
          <span className="flex items-center gap-1 bg-amber-500/20 text-amber-400 border border-amber-500/40 px-2 py-0.5 rounded text-[11px] font-mono font-bold">
            <AlertTriangle className="w-3 h-3" /> LIKELY (SCANNER)
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 bg-slate-800 text-slate-400 border border-slate-700 px-2 py-0.5 rounded text-[11px] font-mono">
            <Info className="w-3 h-3" /> NEEDS REVIEW
          </span>
        );
    }
  };

  const getScannerSourceBadge = (scanner: string) => {
    switch (scanner.toLowerCase()) {
      case 'semgrep':
        return <span className="bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-mono px-1.5 py-0.5 rounded">Semgrep OSS</span>;
      case 'dependencies':
        return <span className="bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-mono px-1.5 py-0.5 rounded">OSV.dev</span>;
      case 'headers':
        return <span className="bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-mono px-1.5 py-0.5 rounded">Security Headers</span>;
      case 'secrets':
        return <span className="bg-orange-500/20 text-orange-300 border border-orange-500/30 text-[10px] font-mono px-1.5 py-0.5 rounded">Secret Scanner</span>;
      case 'routes':
        return <span className="bg-sky-500/20 text-sky-300 border border-sky-500/30 text-[10px] font-mono px-1.5 py-0.5 rounded">Router AST</span>;
      default:
        return <span className="bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-mono px-1.5 py-0.5 rounded">{scanner}</span>;
    }
  };

  const isIdorHero = finding.rule_id === 'ROUTE-IDOR-CANDIDATE';

  return (
    <div
      onClick={() => onSelect(finding)}
      className={`bg-surface border rounded-xl p-5 transition-all hover:bg-slate-800/60 cursor-pointer shadow-sm ${
        isIdorHero ? 'border-sky-500/40 bg-sky-950/15 ring-1 ring-sky-500/20' : 'border-surface-border'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          {/* Badges Bar */}
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${getSeverityBadge(finding.severity)}`}>
              {finding.severity}
            </span>
            {getConfidenceBadge(finding.confidence, finding.status)}
            {getScannerSourceBadge(finding.scanner)}
            <span className="text-[11px] text-slate-400 font-mono">[{finding.rule_id}]</span>
          </div>

          {/* Title */}
          <h4 className="text-sm font-bold text-white mb-1.5 flex items-center gap-2">
            {finding.title}
            {isIdorHero && (
              <span className="bg-sky-500 text-slate-950 text-[10px] font-extrabold px-1.5 py-0.2 rounded uppercase font-mono">
                HERO VERIFICATION TARGET
              </span>
            )}
          </h4>

          {/* Plain-English Summary */}
          {explanation?.plain_summary && (
            <p className="text-xs text-slate-300 leading-relaxed mb-2 font-sans line-clamp-2">
              {explanation.plain_summary}
            </p>
          )}

          {/* Location */}
          <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
            <span>Location:</span>
            <code className="text-slate-300 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
              {finding.location}
            </code>
          </div>
        </div>

        {/* Action Button & Chevron */}
        <div className="flex items-center gap-2 self-center">
          {isIdorHero && finding.confidence === 'likely' && onVerifyExploit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onVerifyExploit(finding);
              }}
              className="flex items-center gap-1.5 bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold px-3.5 py-2 rounded-lg text-xs font-mono transition-all shadow-md hover:shadow-rose-500/20"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              VERIFY EXPLOIT
            </button>
          )}
          <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-slate-300 transition-colors" />
        </div>
      </div>
    </div>
  );
};
