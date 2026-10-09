import React, { useState, useRef } from 'react';
import { Play, CheckCircle2, ShieldCheck, Server, GitBranch, FileArchive, Globe, ShieldAlert } from 'lucide-react';

type TargetType = 'demo' | 'url' | 'git' | 'zip';

interface ScanSetupProps {
  onStartScan: (targetUrl: string, targetType: TargetType, file?: File) => void;
  isScanning: boolean;
}

export const ScanSetup: React.FC<ScanSetupProps> = ({ onStartScan, isScanning }) => {
  const [targetType, setTargetType] = useState<TargetType>('demo');
  const [targetUrl, setTargetUrl] = useState('http://localhost:5001');
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (targetType === 'zip' && !file) return;
    if (targetType !== 'zip' && !targetUrl) return;
    onStartScan(targetUrl, targetType, file || undefined);
  };

  const getTargetIcon = () => {
    switch (targetType) {
      case 'demo': return <Server className="w-4 h-4 text-brand" />;
      case 'url': return <Globe className="w-4 h-4 text-brand" />;
      case 'git': return <GitBranch className="w-4 h-4 text-brand" />;
      case 'zip': return <FileArchive className="w-4 h-4 text-brand" />;
    }
  };

  return (
    <div className="bg-surface border border-surface-border rounded-xl p-6 shadow-lg mb-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-bold text-text flex items-center gap-2">
            {getTargetIcon()}
            Target Configuration
          </h2>
          <p className="text-xs text-text-muted">Specify the application endpoint and repository scope</p>
        </div>

        {/* Ownership Status Badge */}
        {targetType === 'demo' ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-sev-low-bg border border-sev-low-border text-sev-low-text text-xs font-mono">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Allowlisted Demo Target</span>
          </div>
        ) : targetType === 'url' ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-sev-info-bg border border-sev-info-border text-text-secondary text-xs font-mono">
            <Globe className="w-3.5 h-3.5" />
            <span>External URL</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-brand/10 border border-brand/30 text-brand text-xs font-mono">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Source Code Analysis</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <label className="block text-xs font-mono text-text-muted mb-1">Target Type</label>
            <select
              value={targetType}
              onChange={(e) => {
                setTargetType(e.target.value as TargetType);
                if (e.target.value === 'demo') setTargetUrl('http://localhost:5001');
                else if (e.target.value === 'url') setTargetUrl('https://example.com');
                else if (e.target.value === 'git') setTargetUrl('https://github.com/example/repo');
                else setTargetUrl('');
              }}
              disabled={isScanning}
              className="w-full bg-surface-raised border border-surface-border rounded-lg px-3 py-2 text-sm font-mono text-text focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-50"
            >
              <option value="demo">Demo Target (Bundled)</option>
              <option value="url">Deployed URL (DAST)</option>
              <option value="git">Git Repository (SAST)</option>
              <option value="zip">ZIP Archive (SAST)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            {targetType === 'zip' ? (
              <>
                <label className="block text-xs font-mono text-text-muted mb-1">Source Code Archive (.zip)</label>
                <input
                  type="file"
                  accept=".zip"
                  ref={fileInputRef}
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  disabled={isScanning}
                  className="w-full bg-surface-raised border border-surface-border rounded-lg px-3 py-1.5 text-sm font-mono text-text focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-50"
                />
              </>
            ) : (
              <>
                <label className="block text-xs font-mono text-text-muted mb-1">Target Application URL</label>
                <input
                  type="text"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  disabled={isScanning}
                  className="w-full bg-surface-raised border border-surface-border rounded-lg px-3 py-2 text-sm font-mono text-text focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-50"
                  placeholder="https://..."
                />
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="text-xs text-text-muted flex items-center gap-1">
            {targetType === 'demo' && (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-brand" />
                <span>Pre-seeded accounts: <code className="bg-surface-raised px-1 rounded">alice</code>, <code className="bg-surface-raised px-1 rounded">bob</code></span>
              </>
            )}
            {targetType === 'url' && (
              <>
                <Globe className="w-3.5 h-3.5 text-brand" />
                <span>Safe checks only. Avoid denial of service.</span>
              </>
            )}
            {(targetType === 'git' || targetType === 'zip') && (
              <>
                <GitBranch className="w-3.5 h-3.5 text-brand" />
                <span>Runs static analysis engines locally.</span>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={isScanning || (targetType === 'zip' && !file) || (targetType !== 'zip' && !targetUrl)}
            className="flex items-center gap-2 bg-brand hover:bg-brand-hover disabled:bg-surface-border disabled:text-text-muted text-white font-bold px-5 py-2.5 rounded-lg text-sm transition-all shadow-md disabled:cursor-not-allowed font-mono"
          >
            <Play className="w-4 h-4 fill-current" />
            {isScanning ? 'SCAN IN PROGRESS...' : 'START SCAN'}
          </button>
        </div>
      </form>
    </div>
  );
};
