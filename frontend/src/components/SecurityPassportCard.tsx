import React from 'react';
import { ShieldCheck, Calendar, Shield, MapPin, Hash, QrCode, Copy, Globe, Archive, GitBranch, CheckCircle, AlertTriangle, Clock, XCircle, ArrowRight } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { API_BASE } from '../api/client';
interface PassportProps {
  passport: {
    id?: number;
    scan_id: number;
    reference_id: string;
    target_url: string;
    target_type: string;
    assessment_status: string;
    score: number | null;
    finding_counts_json: string;
    coverage_json: string;
    issued_at: string;
  };
  onClick?: () => void;
  fullSize?: boolean;
}

export const SecurityPassportCard: React.FC<PassportProps> = ({ passport, onClick, fullSize = false }) => {
  let counts = { critical: 0, high: 0, medium: 0, low: 0 };
  let coverage = { executed: 0, total: 0 };
  let toolCoverage: Record<string, any> = {};
  
  try {
    if (passport.finding_counts_json) counts = JSON.parse(passport.finding_counts_json);
    if (passport.coverage_json) {
      const cov = JSON.parse(passport.coverage_json);
      coverage = cov;
      if (cov.tool_coverage) toolCoverage = cov.tool_coverage;
    }
  } catch (e) {
    console.error("Error parsing passport JSON fields", e);
  }

  const dateStr = new Date(passport.issued_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC'
  });
  
  const getProjectName = (url: string, type: string) => {
    if (type === 'uploaded_zip' || url.startsWith('uploaded-zip://')) {
      const parts = url.replace('uploaded-zip://', '').split('/');
      return parts[parts.length - 1] || 'Uploaded Repository';
    }
    try {
      const u = new URL(url);
      if (u.hostname === 'github.com') {
        const parts = u.pathname.split('/').filter(Boolean);
        return parts.length >= 2 ? parts[1] : (parts[0] || u.hostname);
      }
      return u.hostname;
    } catch {
      const parts = url.split('/');
      return parts[parts.length - 1] || url;
    }
  };

  const getTargetIcon = (type: string) => {
    if (type === 'uploaded_zip') return <Archive className="w-4 h-4 text-[#17324D]" />;
    if (type === 'git_repository') return <GitBranch className="w-4 h-4 text-[#17324D]" />;
    return <Globe className="w-4 h-4 text-[#17324D]" />;
  };

  const projectName = getProjectName(passport.target_url, passport.target_type);
  const scoreVal = passport.score !== null ? passport.score : 0;
  
  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (scoreVal / 100) * circumference;

  const coveragePercent = coverage.total > 0 ? Math.round((coverage.executed / coverage.total) * 100) : 0;

  // Calculate tool summary
  let scannersCompleted = 0;
  let checkSkipped = 0;
  let timedOut = 0;
  let failed = 0;

  Object.values(toolCoverage).forEach(t => {
    if (t.status === 'completed') scannersCompleted++;
    else if (t.status === 'skipped') checkSkipped++;
    else if (t.status === 'timeout') timedOut++;
    else failed++;
  });

  const handleCopy = (e: React.MouseEvent, text: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
  };

  return (
    <div 
      className={`relative overflow-hidden rounded-2xl border border-[#DCE6E2] bg-[#FBFCFA] transition-all flex flex-col ${onClick ? 'cursor-pointer hover:shadow-lg hover:-translate-y-1' : 'shadow-md'} w-full`}
      style={{ minHeight: '300px' }}
      onClick={onClick}
    >
      {/* Background Gradient */}
      <div className="absolute top-0 right-0 w-1/2 h-1/2 bg-gradient-to-bl from-[#E9F6F0] to-transparent opacity-80 pointer-events-none"></div>
      
      {/* Wave pattern SVG background overlay (very subtle) */}
      <div className="absolute top-0 right-0 w-[400px] h-[300px] opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 100% 0%, #078577 0%, transparent 50%)' }}></div>

      {/* Header */}
      <div className="relative flex items-center justify-between px-4 sm:px-5 pt-4 pb-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center justify-center bg-[#078577] text-white p-1.5 rounded-lg shadow-sm shrink-0">
            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-1.5 sm:gap-2 truncate">
              <span className="font-extrabold text-[#17324D] text-base sm:text-lg tracking-tight leading-none">VibeGuard</span>
              <span className="font-black tracking-widest text-[#17324D] text-[10px] sm:text-xs uppercase leading-none hidden xs:inline">SECURITY PASSPORT</span>
            </div>
            <span className="text-[#526579] text-[8px] sm:text-[9px] font-medium tracking-wide mt-1 truncate">Evidence-backed application assessment</span>
          </div>
        </div>
        
        <div className="flex items-center bg-[#F0F4F2] rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 border border-[#DCE6E2]/50 shadow-sm shrink-0 ml-2">
          <div className="text-right mr-1.5 sm:mr-2">
            <p className="text-[7px] sm:text-[8px] uppercase tracking-wider text-[#526579] font-bold mb-0.5">Ref No.</p>
            <p className="font-mono font-bold text-[#17324D] tracking-wider text-[9px] sm:text-[10px] leading-none">{passport.reference_id}</p>
          </div>
          <button 
            onClick={(e) => handleCopy(e, passport.reference_id)}
            className="text-[#526579] hover:text-[#078577] transition-colors p-1 shrink-0"
            title="Copy Reference"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-5">
        <div className="h-[1px] w-full bg-[#DCE6E2]"></div>
      </div>


      {/* Main Content: 3 Columns */}
      <div className="relative px-4 sm:px-5 py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-[minmax(0,11fr)_120px_minmax(0,10fr)] md:grid-cols-[minmax(0,12fr)_130px_minmax(0,11fr)] gap-4 sm:gap-5 flex-grow items-start">
        
        {/* Left Column: Application Details */}
        <div className="flex flex-col space-y-3.5">
          <div>
            <p className="text-[8px] sm:text-[9px] uppercase tracking-widest text-[#526579] font-bold mb-1">Assessed Application</p>
            <h2 className="font-bold text-[#17324D] text-base sm:text-lg truncate" title={projectName}>{projectName}</h2>
            
            <div className="flex items-center gap-1.5 mt-1">
              <Globe className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <a 
                href={passport.target_url.startsWith('http') ? passport.target_url : '#'} 
                target="_blank" 
                rel="noreferrer"
                className="text-blue-600 font-medium text-[11px] sm:text-xs truncate hover:underline"
                onClick={e => e.stopPropagation()}
                title={passport.target_url}
              >
                {passport.target_url}
              </a>
            </div>
          </div>
          
          <div className="space-y-2.5 pt-1">
            <div className="flex items-start gap-2">
              <div className="mt-0.5 opacity-60 shrink-0">
                {getTargetIcon(passport.target_type)}
              </div>
              <div className="min-w-0">
                <p className="text-[7.5px] sm:text-[8px] uppercase tracking-wider text-[#526579] font-bold mb-0.5">Target Type</p>
                <p className="font-semibold text-[#17324D] text-[11px] sm:text-xs capitalize truncate">{passport.target_type.replace('_', ' ')}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <div className="mt-0.5 opacity-60 shrink-0">
                <Hash className="w-3.5 h-3.5 text-[#17324D]" />
              </div>
              <div className="min-w-0">
                <p className="text-[7.5px] sm:text-[8px] uppercase tracking-wider text-[#526579] font-bold mb-0.5">Assessment ID</p>
                <p className="font-semibold text-[#17324D] text-[11px] sm:text-xs truncate">#{passport.scan_id}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <div className="mt-0.5 opacity-60 shrink-0">
                <Calendar className="w-3.5 h-3.5 text-[#17324D]" />
              </div>
              <div className="min-w-0">
                <p className="text-[7.5px] sm:text-[8px] uppercase tracking-wider text-[#526579] font-bold mb-0.5">Date of Issue</p>
                <p className="font-semibold text-[#17324D] text-[11px] sm:text-xs truncate">{dateStr}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Center Column: Security Score */}
        <div className="flex flex-col items-center justify-center sm:border-l sm:border-r border-[#DCE6E2]/50 px-2 h-full">
          <div className="relative flex flex-col items-center justify-center mb-2 sm:mb-3">
            <svg viewBox="0 0 180 180" className="w-[100px] h-[100px] sm:w-[120px] sm:h-[120px] md:w-[130px] md:h-[130px] transform -rotate-90">
              <circle
                cx="90"
                cy="90"
                r={radius}
                className="stroke-[#E9F6F0]"
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="90"
                cy="90"
                r={radius}
                className="stroke-[#078577] transition-all duration-1000 ease-out"
                strokeWidth="10"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <p className="text-[5.5px] sm:text-[6px] md:text-[6.5px] uppercase tracking-widest text-[#526579] font-bold mb-0.5 text-center leading-tight">Security<br/>Score</p>
              <div className="flex items-baseline mt-[-2px] mb-[-2px] sm:mt-[-4px] sm:mb-[-4px]">
                <span className="font-black text-[#17324D] text-3xl sm:text-4xl md:text-[40px] tracking-tighter leading-none">{passport.score !== null ? passport.score : '-'}</span>
              </div>
              <span className="text-[7.5px] sm:text-[8px] md:text-[9px] text-[#526579] font-bold">/ 100</span>
            </div>
          </div>
          
          <div className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl ${passport.assessment_status === 'ASSESSMENT COMPLETE' ? 'bg-[#E9F6F0] text-[#078577]' : 'bg-[#F0F4F2] text-[#526579]'} font-bold text-[7px] sm:text-[8px] uppercase tracking-wide w-full max-w-[140px] shadow-sm`}>
            <CheckCircle className="w-3 h-3 shrink-0" />
            <span className="whitespace-normal text-center leading-[1.2] break-words">{passport.assessment_status}</span>
          </div>
        </div>

        {/* Right Column: Findings & Coverage */}
        <div className="flex flex-col justify-between h-full space-y-3.5">
          <div>
            <p className="text-[8px] sm:text-[9px] uppercase tracking-widest text-[#526579] font-bold mb-1.5 sm:mb-2">Findings Summary</p>
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              {/* Critical */}
              <div className="bg-red-50 border border-red-100 rounded-lg p-1.5 sm:p-2 flex flex-col items-center justify-center shadow-sm">
                <span className="text-xl sm:text-2xl font-black text-red-600 leading-none mb-0.5">{counts.critical}</span>
                <span className="text-[9px] sm:text-[10px] font-semibold text-red-700">Critical</span>
              </div>
              {/* High */}
              <div className="bg-orange-50 border border-orange-100 rounded-lg p-1.5 sm:p-2 flex flex-col items-center justify-center shadow-sm">
                <span className="text-xl sm:text-2xl font-black text-orange-600 leading-none mb-0.5">{counts.high}</span>
                <span className="text-[9px] sm:text-[10px] font-semibold text-orange-700">High</span>
              </div>
              {/* Medium */}
              <div className="bg-yellow-50 border border-yellow-100/50 rounded-lg p-1.5 sm:p-2 flex flex-col items-center justify-center shadow-sm">
                <span className="text-xl sm:text-2xl font-black text-yellow-600 leading-none mb-0.5">{counts.medium}</span>
                <span className="text-[9px] sm:text-[10px] font-semibold text-yellow-700">Medium</span>
              </div>
              {/* Low */}
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-1.5 sm:p-2 flex flex-col items-center justify-center shadow-sm">
                <span className="text-xl sm:text-2xl font-black text-blue-600 leading-none mb-0.5">{counts.low}</span>
                <span className="text-[9px] sm:text-[10px] font-semibold text-blue-700">Low</span>
              </div>
            </div>
          </div>

          <div>
            <p className="text-[8px] sm:text-[9px] uppercase tracking-widest text-[#526579] font-bold mb-1.5">Scanner Coverage</p>
            <div className="w-full bg-[#E9F6F0] rounded-full h-1.5 sm:h-2 mb-1">
              <div className="bg-[#078577] h-1.5 sm:h-2 rounded-full transition-all" style={{ width: `${coveragePercent}%` }}></div>
            </div>
            <div className="flex justify-between items-center text-[10px] sm:text-[11px]">
              <span className="font-medium text-[#17324D] truncate mr-2">{coverage.executed} / {coverage.total} checks</span>
              <span className="font-bold text-[#078577] shrink-0">{coveragePercent}%</span>
            </div>
          </div>
        </div>

      </div>

      {/* Action/Footer Row */}
      <div className="px-4 sm:px-5 pb-4 sm:pb-5 mt-auto">
        <div className="flex flex-wrap items-center justify-between border-t border-[#DCE6E2] pt-3 gap-2">
          
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 bg-[#F8FAF9] px-2 py-1 rounded border border-[#DCE6E2]/60">
              <ShieldCheck className="w-3.5 h-3.5 text-green-600" />
              <div className="flex items-baseline gap-1">
                <span className="font-bold text-[#17324D] text-xs leading-none">{scannersCompleted}</span>
                <span className="text-[7.5px] uppercase tracking-wider text-[#526579] font-bold leading-none hidden sm:inline">Completed</span>
              </div>
            </div>

            {checkSkipped > 0 && (
              <div className="flex items-center gap-1.5 bg-orange-50/50 px-2 py-1 rounded border border-orange-100/50">
                <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                <div className="flex items-baseline gap-1">
                  <span className="font-bold text-[#17324D] text-xs leading-none">{checkSkipped}</span>
                  <span className="text-[7.5px] uppercase tracking-wider text-[#526579] font-bold leading-none hidden sm:inline">Skipped</span>
                </div>
              </div>
            )}

            {timedOut > 0 && (
              <div className="flex items-center gap-1.5 bg-blue-50/50 px-2 py-1 rounded border border-blue-100/50">
                <Clock className="w-3.5 h-3.5 text-blue-500" />
                <div className="flex items-baseline gap-1">
                  <span className="font-bold text-[#17324D] text-xs leading-none">{timedOut}</span>
                  <span className="text-[7.5px] uppercase tracking-wider text-[#526579] font-bold leading-none hidden sm:inline">Time Out</span>
                </div>
              </div>
            )}

            {failed > 0 && (
              <div className="flex items-center gap-1.5 bg-red-50/50 px-2 py-1 rounded border border-red-100/50">
                <XCircle className="w-3.5 h-3.5 text-red-500" />
                <div className="flex items-baseline gap-1">
                  <span className="font-bold text-[#17324D] text-xs leading-none">{failed}</span>
                  <span className="text-[7.5px] uppercase tracking-wider text-[#526579] font-bold leading-none hidden sm:inline">Failed</span>
                </div>
              </div>
            )}
          </div>
          
          <a 
            href={`${API_BASE}/api/scans/${passport.scan_id}/report/html`}
            target="_blank"
            rel="noreferrer"
            onClick={e => e.stopPropagation()}
            className="flex items-center justify-center gap-1.5 bg-white border border-[#DCE6E2] hover:border-[#078577] text-[#078577] px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg font-bold text-[9px] sm:text-[10px] transition-colors shadow-sm whitespace-nowrap ml-auto"
          >
            Full Report <ArrowRight className="w-3 h-3" />
          </a>

        </div>

        <div className="flex items-center justify-between mt-2.5">
          <p className="text-[7.5px] font-medium text-[#526579] truncate mr-2">
            VibeGuard assessment snapshot — Not a security certification.
          </p>
          <p className="text-[7.5px] font-medium text-[#526579] whitespace-nowrap">
            Generated on {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
      </div>
    </div>
  );
};
