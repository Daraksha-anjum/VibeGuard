import React from 'react';
import { Loader2, CheckCircle2, Terminal } from 'lucide-react';

interface LiveScanTimelineProps {
  currentScanner: string;
  scannerProgress: string;
  logs: string[];
  isScanning: boolean;
}

export const LiveScanTimeline: React.FC<LiveScanTimelineProps> = ({
  currentScanner,
  scannerProgress,
  logs,
  isScanning
}) => {
  if (!isScanning && logs.length === 0) return null;

  return (
    <div className="bg-surface border border-surface-border rounded-xl p-5 shadow-lg mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-brand" />
          <h3 className="text-sm font-bold text-text uppercase font-mono tracking-wider">Live Scan Telemetry</h3>
        </div>
        {isScanning && (
          <div className="flex items-center gap-2 text-xs font-mono text-brand">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Scanning: {currentScanner} ({scannerProgress})</span>
          </div>
        )}
      </div>

      {/* Terminal Output Box */}
      <div className="bg-surface-raised border border-surface-border rounded-lg p-3 font-mono text-xs text-text max-h-40 overflow-y-auto space-y-1 shadow-inner">
        {logs.map((log, index) => (
          <div key={index} className="flex items-start gap-2">
            <span className="text-brand font-bold">&gt;</span>
            <span className="break-words max-w-full">{log}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
