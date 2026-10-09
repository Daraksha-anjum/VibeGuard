import React from 'react';
import { Finding } from '../types';
import { AlertCircle, AlertTriangle, CheckCircle, Info, ChevronRight, Zap } from 'lucide-react';

interface FindingCardProps {
  finding: Finding;
  onSelect: (finding: Finding) => void;
  onVerifyExploit?: (finding: Finding) => void;
}

export const FindingCard: React.FC<FindingCardProps> = ({ finding, onSelect, onVerifyExploit }) => {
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
          <CheckCircle className="w-3 h-3" /> FIXED
        </span>
      );
    }
    switch (conf.toLowerCase()) {
      case 'confirmed':
        return (
          <span className="flex items-center gap-1 bg-rose-500/20 text-rose-400 border border-rose-500/40 px-2 py-0.5 rounded text-[11px] font-mono font-bold">
            <AlertCircle className="w-3 h-3" /> CONFIRMED
          </span>
        );
      case 'likely':
        return (
          <span className="flex items-center gap-1 bg-amber-500/20 text-amber-400 border border-amber-500/40 px-2 py-0.5 rounded text-[11px] font-mono font-bold">
            <AlertTriangle className="w-3 h-3" /> LIKELY
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 bg-slate-800 text-slate-400 border border-slate-700 px-2 py-0.5 rounded text-[11px] font-mono">
            <Info className="w-3 h-3" /> REVIEW
          </span>
        );
    }
  };

  const isIdorHero = finding.rule_id === 'ROUTE-IDOR-CANDIDATE';

  return (
    <div
      onClick={() => onSelect(finding)}
      className={`bg-surface border rounded-xl p-4 transition-all hover:bg-slate-800/60 cursor-pointer shadow-sm ${
        isIdorHero ? 'border-sky-500/40 bg-sky-950/10' : 'border-surface-border'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          {/* Top Badges */}
          <div className="flex items-center gap-2 mb-2">
            <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${getSeverityBadge(finding.severity)}`}>
              {finding.severity}
            </span>
            {getConfidenceBadge(finding.confidence, finding.status)}
            <span className="text-xs text-slate-400 font-mono">[{finding.scanner}]</span>
          </div>

          {/* Title */}
          <h4 className="text-sm font-bold text-white mb-1 flex items-center gap-1.5">
            {finding.title}
            {isIdorHero && (
              <span className="bg-sky-500 text-slate-950 text-[10px] font-extrabold px-1.5 py-0.2 rounded uppercase font-mono">
                HERO DEMO
              </span>
            )}
          </h4>

          {/* Location */}
          <p className="text-xs text-slate-400 font-mono truncate">
            Location: <span className="text-slate-300">{finding.location}</span>
          </p>
        </div>

        {/* Action Button */}
        <div className="flex items-center gap-2">
          {isIdorHero && finding.confidence === 'likely' && onVerifyExploit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onVerifyExploit(finding);
              }}
              className="flex items-center gap-1 bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold px-3 py-1.5 rounded text-xs font-mono transition-all"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              VERIFY EXPLOIT
            </button>
          )}
          <ChevronRight className="w-5 h-5 text-slate-500" />
        </div>
      </div>
    </div>
  );
};
