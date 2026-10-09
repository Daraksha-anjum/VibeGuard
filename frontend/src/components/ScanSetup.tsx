import React, { useState } from 'react';
import { Play, CheckCircle2, ShieldCheck, Server } from 'lucide-react';

interface ScanSetupProps {
  onStartScan: (targetUrl: string, demoMode: boolean) => void;
  isScanning: boolean;
}

export const ScanSetup: React.FC<ScanSetupProps> = ({ onStartScan, isScanning }) => {
  const [targetUrl, setTargetUrl] = useState('http://localhost:5001');
  const [isDemo, setIsDemo] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartScan(targetUrl, isDemo);
  };

  return (
    <div className="bg-surface border border-surface-border rounded-xl p-6 shadow-lg mb-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-sky-400" />
            Target Configuration
          </h2>
          <p className="text-xs text-slate-400">Specify the application endpoint and repository scope</p>
        </div>

        {/* Ownership Status Badge */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Allowlisted Demo Target</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-mono text-slate-400 mb-1">Target Application URL</label>
            <input
              type="text"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              disabled={isScanning}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 disabled:opacity-50"
              placeholder="http://localhost:5001"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">Testing Mode</label>
            <div className="flex items-center h-[38px] px-3 bg-slate-900 border border-slate-700 rounded-lg">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={isDemo}
                  onChange={(e) => setIsDemo(e.target.checked)}
                  disabled={isScanning}
                  className="rounded bg-slate-800 border-slate-600 text-sky-500 focus:ring-0"
                />
                <span>Demo Target Scope</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Pre-seeded accounts: <code>alice</code> (User A), <code>bob</code> (User B)</span>
          </div>

          <button
            type="submit"
            disabled={isScanning}
            className="flex items-center gap-2 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-700 text-slate-950 font-bold px-5 py-2.5 rounded-lg text-sm transition-all shadow-md hover:shadow-sky-500/20 disabled:cursor-not-allowed font-mono"
          >
            <Play className="w-4 h-4 fill-current" />
            {isScanning ? 'SCAN IN PROGRESS...' : 'RUN DEMO SCAN'}
          </button>
        </div>
      </form>
    </div>
  );
};
