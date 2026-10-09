import React from 'react';
import { ScoreBreakdown } from '../types';
import { ShieldAlert, Info } from 'lucide-react';

interface ScoreCardProps {
  score: ScoreBreakdown | null;
}

export const ScoreCard: React.FC<ScoreCardProps> = ({ score }) => {
  if (!score) return null;

  const currentScore = score.score;
  const getScoreColor = (s: number) => {
    if (s >= 80) return 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10';
    if (s >= 50) return 'text-amber-400 border-amber-500/40 bg-amber-500/10';
    return 'text-rose-400 border-rose-500/40 bg-rose-500/10';
  };

  return (
    <div className="bg-surface border border-surface-border rounded-xl p-5 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-400">Security Posture Score</span>
          <div className="group relative">
            <Info className="w-3.5 h-3.5 text-slate-500 cursor-help" />
            <div className="absolute left-0 bottom-6 hidden group-hover:block w-72 bg-slate-900 border border-slate-700 text-slate-300 text-xs p-3 rounded-lg shadow-xl z-50 pointer-events-none">
              <p className="font-bold text-white mb-1">Deterministic Formula:</p>
              <p>Base: 100</p>
              <p>Critical: -25 (Confirmed) / -12 (Likely)</p>
              <p>High: -12 (Confirmed) / -6 (Likely)</p>
              <p>Medium: -5 (Confirmed) / -2 (Likely)</p>
              <p>Fixed Findings = 0 Deduction</p>
            </div>
          </div>
        </div>
        <span className="text-xs font-mono text-slate-400">CHECKS: {score.checks_run} / {score.checks_total}</span>
      </div>

      <div className="flex items-baseline gap-4 mb-4">
        <div className={`text-4xl font-extrabold font-mono px-3 py-1 rounded-lg border ${getScoreColor(currentScore)}`}>
          {currentScore}
        </div>
        <div>
          <p className="text-sm font-medium text-slate-200">
            {currentScore >= 80 ? 'Good Posture' : currentScore >= 50 ? 'Moderate Risk' : 'Action Required'}
          </p>
          <p className="text-xs text-slate-400">Calculated strictly from verified and candidate findings</p>
        </div>
      </div>

      {/* Confidence Counts Grid */}
      <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-800 text-center font-mono text-xs">
        <div className="p-2 rounded bg-slate-900/60 border border-rose-900/40">
          <span className="text-rose-400 block font-bold text-base">{score.counts_by_confidence.confirmed}</span>
          <span className="text-slate-400 text-[10px] uppercase">Confirmed</span>
        </div>
        <div className="p-2 rounded bg-slate-900/60 border border-amber-900/40">
          <span className="text-amber-400 block font-bold text-base">{score.counts_by_confidence.likely}</span>
          <span className="text-slate-400 text-[10px] uppercase">Likely</span>
        </div>
        <div className="p-2 rounded bg-slate-900/60 border border-slate-800">
          <span className="text-slate-400 block font-bold text-base">{score.counts_by_confidence.needs_review}</span>
          <span className="text-slate-500 text-[10px] uppercase">Review</span>
        </div>
        <div className="p-2 rounded bg-slate-900/60 border border-emerald-900/40">
          <span className="text-emerald-400 block font-bold text-base">{score.counts_by_confidence.fixed}</span>
          <span className="text-slate-400 text-[10px] uppercase">Fixed</span>
        </div>
      </div>
    </div>
  );
};
