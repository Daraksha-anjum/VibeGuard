import React from 'react';
import { Shield, Activity, Database, CheckCircle2, AlertTriangle } from 'lucide-react';
import { HealthStatus } from '../types';

interface HeaderProps {
  health: HealthStatus | null;
  mode: 'LIVE' | 'CACHED DEMO' | 'OFFLINE FALLBACK';
}

export const Header: React.FC<HeaderProps> = ({ health, mode }) => {
  return (
    <header className="border-b border-surface-border bg-surface/80 backdrop-blur sticky top-0 z-40 px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Logo & Product Statement */}
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">VibeGuard</h1>
              <span className="text-xs px-2 py-0.5 rounded font-mono bg-sky-500/20 text-sky-400 border border-sky-500/30 font-semibold">
                NEXORA 2026
              </span>
            </div>
            <p className="text-xs text-slate-400">Security Verification Platform for AI-Built Applications</p>
          </div>
        </div>

        {/* Status Indicators & Mode Badges */}
        <div className="flex items-center gap-3">
          {/* Explicit Mode Indicator */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-mono font-medium border bg-slate-900 border-slate-700">
            <span className={`w-2 h-2 rounded-full ${mode === 'LIVE' ? 'bg-emerald-400 animate-pulse' : mode === 'CACHED DEMO' ? 'bg-amber-400' : 'bg-purple-400'}`}></span>
            <span className="text-slate-300">{mode}</span>
          </div>

          {/* System Health */}
          <div className="hidden md:flex items-center gap-2 text-xs font-mono text-slate-400 bg-slate-900/60 px-3 py-1 rounded border border-slate-800">
            <Activity className="w-3.5 h-3.5 text-sky-400" />
            <span>Target:</span>
            <span className={health?.demo_target === 'online' ? 'text-emerald-400 font-semibold' : 'text-rose-400'}>
              {health?.demo_target || 'checking...'}
            </span>
            <span className="text-slate-600">|</span>
            <span>API:</span>
            <span className="text-emerald-400 font-semibold">online</span>
          </div>
        </div>
      </div>
    </header>
  );
};
