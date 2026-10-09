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
        return 'bg-sev-critical-bg text-sev-critical-text border-sev-critical-border';
      case 'high':
        return 'bg-sev-high-bg text-sev-high-text border-sev-high-border';
      case 'medium':
        return 'bg-sev-medium-bg text-sev-medium-text border-sev-medium-border';
      default:
        return 'bg-sev-info-bg text-sev-info-text border-sev-info-border';
    }
  };

  const getConfidenceBadge = (f: Finding) => {
    if (f.status.toLowerCase() === 'fixed') {
      return (
        <span className="flex items-center gap-1 bg-sev-low-bg text-sev-low-text border border-sev-low-border px-2 py-0.5 rounded text-[11px] font-mono font-bold">
          <CheckCircle className="w-3 h-3" /> FIX VERIFIED
        </span>
      );
    }
    
    if (f.is_exploit_proven) {
        return (
          <span className="flex items-center gap-1 bg-sev-critical-bg text-sev-critical-text border border-sev-critical-border px-2 py-0.5 rounded text-[11px] font-mono font-bold">
            <Zap className="w-3 h-3 fill-current" /> CONFIRMED EXPLOIT
          </span>
        );
    }
    
    switch (f.confidence.toLowerCase()) {
      case 'confirmed':
        return (
          <span className="flex items-center gap-1 bg-sev-critical-bg text-sev-critical-text border border-sev-critical-border px-2 py-0.5 rounded text-[11px] font-mono font-bold">
            <ShieldCheck className="w-3 h-3" /> CONFIRMED OBSERVATION
          </span>
        );
      case 'likely':
        return (
          <span className="flex items-center gap-1 bg-sev-high-bg text-sev-high-text border border-sev-high-border px-2 py-0.5 rounded text-[11px] font-mono font-bold">
            <AlertTriangle className="w-3 h-3" /> LIKELY (SCANNER)
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 bg-sev-info-bg text-sev-info-text border border-sev-info-border px-2 py-0.5 rounded text-[11px] font-mono">
            <Info className="w-3 h-3" /> NEEDS REVIEW
          </span>
        );
    }
  };

  const getScannerSourceBadge = (scanner: string) => {
    let label = scanner;
    switch (scanner.toLowerCase()) {
      case 'semgrep': label = 'Semgrep OSS'; break;
      case 'dependencies': label = 'OSV.dev'; break;
      case 'headers': label = 'Security Headers'; break;
      case 'secrets': label = 'Secret Scanner'; break;
      case 'routes': label = 'Router AST'; break;
    }
    return <span className="bg-surface-raised text-text-secondary border border-surface-border text-[10px] font-mono px-1.5 py-0.5 rounded">{label}</span>;
  };

  const isIdorHero = finding.rule_id === 'ROUTE-IDOR-CANDIDATE';

  return (
    <div
      onClick={() => onSelect(finding)}
      className={`bg-surface border rounded-xl p-5 transition-all hover:bg-surface-raised cursor-pointer shadow-sm ${
        isIdorHero ? 'border-brand/40 bg-brand/5 ring-1 ring-brand/20' : 'border-surface-border'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          {/* Badges Bar */}
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${getSeverityBadge(finding.severity)}`}>
              {finding.severity}
            </span>
            {getConfidenceBadge(finding)}
            {getScannerSourceBadge(finding.scanner)}
            <span className="text-[11px] text-text-muted font-mono">[{finding.rule_id}]</span>
          </div>

          {/* Title */}
          <h4 className="text-sm font-bold text-text mb-1.5 flex items-center gap-2">
            {finding.title}
            {isIdorHero && (
              <span className="bg-brand text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded uppercase font-mono">
                HERO VERIFICATION TARGET
              </span>
            )}
          </h4>

          {/* Plain-English Summary */}
          {explanation?.plain_summary && (
            <p className="text-xs text-text-secondary leading-relaxed mb-2 font-sans line-clamp-2">
              {explanation.plain_summary}
            </p>
          )}

          {/* Location */}
          <div className="text-[11px] font-mono text-text-muted flex items-center gap-1">
            <span>Location:</span>
            <code className="text-text-secondary bg-surface-raised px-1.5 py-0.5 rounded border border-surface-border">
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
              className="flex items-center gap-1.5 bg-sev-critical-bg text-sev-critical-text border border-sev-critical-border hover:bg-sev-critical-border/50 font-bold px-3.5 py-2 rounded-lg text-xs font-mono transition-all shadow-md"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              VERIFY EXPLOIT
            </button>
          )}
          <ChevronRight className="w-5 h-5 text-text-muted group-hover:text-text-secondary transition-colors" />
        </div>
      </div>
    </div>
  );
};
