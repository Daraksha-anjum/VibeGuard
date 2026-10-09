import React from 'react';
import { ScoreBreakdown } from '../types';
import { ShieldAlert, Info } from 'lucide-react';

interface ScoreCardProps {
  score: ScoreBreakdown | null;
  isScanning?: boolean;
}

export const ScoreCard: React.FC<ScoreCardProps> = ({ score, isScanning = false }) => {
  if (!score) return null;

  const currentScore = score.score;
  const getScoreColor = (s: number) => {
    if (s >= 80) return 'text-sev-low-text border-sev-low-border bg-sev-low-bg';
    if (s >= 50) return 'text-sev-medium-text border-sev-medium-border bg-sev-medium-bg';
    return 'text-sev-critical-text border-sev-critical-border bg-sev-critical-bg';
  };

  return (
    <div className="bg-surface border border-surface-border rounded-xl p-5 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-text-muted">Security Posture Score</span>
          <div className="group relative">
            <Info className="w-3.5 h-3.5 text-text-muted cursor-help" />
            <div className="absolute left-0 bottom-6 hidden group-hover:block w-72 bg-surface-raised border border-surface-border text-text-secondary text-xs p-3 rounded-lg shadow-xl z-50 pointer-events-none">
              <p className="font-bold text-text mb-1">Deterministic Formula:</p>
              <p>Base: 100</p>
              <p>Critical: -25 (Confirmed) / -12 (Likely)</p>
              <p>High: -12 (Confirmed) / -6 (Likely)</p>
              <p>Medium: -5 (Confirmed) / -2 (Likely)</p>
              <p>Fixed Findings = 0 Deduction</p>
            </div>
          </div>
        </div>
        <span className="text-xs font-mono text-text-muted">CHECKS: {score.checks_run} / {score.checks_total}</span>
      </div>

      <div className="flex items-baseline gap-4 mb-4">
        <div className={`text-4xl font-extrabold font-mono px-3 py-1 rounded-lg border transition-all ${isScanning ? 'border-dashed bg-surface-raised text-text-muted border-surface-border opacity-70 animate-pulse' : getScoreColor(currentScore)}`}>
          {isScanning ? '...' : currentScore}
        </div>
        <div>
          <p className="text-sm font-medium text-text">
            {isScanning ? 'Calculating...' : (currentScore >= 80 ? 'Good Posture' : currentScore >= 50 ? 'Moderate Risk' : 'Action Required')}
          </p>
          <p className="text-xs text-text-muted">
            {isScanning ? 'Score will finalize when scan completes' : 'Calculated strictly from verified and candidate findings'}
          </p>
        </div>
      </div>

      {/* Confidence Counts Grid */}
      <div className="grid grid-cols-4 gap-2 pt-3 border-t border-surface-border text-center font-mono text-xs">
        <div className="p-2 rounded bg-sev-critical-bg border border-sev-critical-border">
          <span className="text-sev-critical-text block font-bold text-base">{score.counts_by_confidence.confirmed}</span>
          <span className="text-text-muted text-[10px] uppercase">Confirmed</span>
        </div>
        <div className="p-2 rounded bg-sev-high-bg border border-sev-high-border">
          <span className="text-sev-high-text block font-bold text-base">{score.counts_by_confidence.likely}</span>
          <span className="text-text-muted text-[10px] uppercase">Likely</span>
        </div>
        <div className="p-2 rounded bg-sev-info-bg border border-sev-info-border">
          <span className="text-text-secondary block font-bold text-base">{score.counts_by_confidence.needs_review}</span>
          <span className="text-text-muted text-[10px] uppercase">Review</span>
        </div>
        <div className="p-2 rounded bg-sev-low-bg border border-sev-low-border">
          <span className="text-sev-low-text block font-bold text-base">{score.counts_by_confidence.fixed}</span>
          <span className="text-text-muted text-[10px] uppercase">Fixed</span>
        </div>
      </div>
    </div>
  );
};
