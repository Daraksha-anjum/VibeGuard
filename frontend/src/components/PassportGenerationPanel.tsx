import React from 'react';
import { Badge, Loader2, Download, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { ScoreBreakdown } from '../types';

interface PassportGenerationPanelProps {
  isScanning: boolean;
  targetUrl: string;
  readyPassportId: string | null;
  score: ScoreBreakdown | null;
  scannerProgress: string;
  onViewPassport: () => void;
  onViewAllPassports: () => void;
}

export const PassportGenerationPanel: React.FC<PassportGenerationPanelProps> = ({
  isScanning,
  targetUrl,
  readyPassportId,
  score,
  scannerProgress,
  onViewPassport,
  onViewAllPassports
}) => {
  if (!isScanning && !readyPassportId) return null;

  return (
    <div className="fixed top-20 right-4 lg:right-6 z-40 w-full max-w-sm sm:max-w-md bg-surface border border-surface-border rounded-xl shadow-lg overflow-hidden flex flex-col animate-in slide-in-from-right-8 duration-300">
      
      {/* Header Area */}
      <div className="bg-gradient-to-r from-[#17324D] to-[#1e4266] p-3 flex items-center gap-3">
        {isScanning ? (
          <div className="relative flex-shrink-0">
            <Loader2 className="w-5 h-5 text-brand animate-spin" />
          </div>
        ) : (
          <div className="bg-[#E9F6F0] p-1.5 rounded-full flex-shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#078577]" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-bold text-white truncate">
            {isScanning ? 'Security Passport Generation' : 'Security Passport Ready'}
          </h4>
          <p className="text-xs text-white/70 truncate">{targetUrl || 'Initializing...'}</p>
        </div>
      </div>

      {/* Body Area */}
      <div className="p-4 bg-surface">
        {isScanning ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-medium text-text-muted">
              <span>Status</span>
              <span className="text-brand capitalize">{scannerProgress || 'Preparing assessment...'}</span>
            </div>
            <div className="w-full h-1.5 bg-surface-raised rounded-full overflow-hidden mt-1">
              <div className="h-full bg-brand rounded-full animate-pulse w-full origin-left"></div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#078577]" />
                <span className="text-sm font-medium text-text">Final Score</span>
              </div>
              <span className="text-xl font-bold font-mono text-[#17324D]">{score?.score ?? 'N/A'} <span className="text-xs text-text-muted">/ 100</span></span>
            </div>
            
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <button 
                  onClick={onViewPassport}
                  className="flex-1 flex items-center justify-center gap-2 py-2 bg-[#078577] text-white text-xs font-medium rounded-lg hover:bg-[#066e62] transition-colors"
                >
                  <Badge className="w-3.5 h-3.5" /> View Passport
                </button>
                <button 
                  onClick={() => window.print()} 
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-surface-raised text-text text-xs font-medium rounded-lg hover:bg-surface-border transition-colors border border-surface-border"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
              <button 
                onClick={onViewAllPassports}
                className="flex items-center justify-center gap-1.5 py-1.5 text-xs text-text-muted hover:text-brand transition-colors"
              >
                View all passports <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
