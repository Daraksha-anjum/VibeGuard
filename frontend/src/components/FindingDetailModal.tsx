import React from 'react';
import { Finding } from '../types';
import { X, ShieldAlert, Code2, CheckCircle2, FileText } from 'lucide-react';

interface FindingDetailModalProps {
  finding: Finding | null;
  onClose: () => void;
}

export const FindingDetailModal: React.FC<FindingDetailModalProps> = ({ finding, onClose }) => {
  if (!finding) return null;

  let evidenceData: any = {};
  try {
    evidenceData = JSON.parse(finding.evidence_json);
  } catch {
    evidenceData = { raw: finding.evidence_json };
  }

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-surface border border-surface-border rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-surface-border flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-sky-400" />
            <h3 className="text-base font-bold text-white">Finding Details</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                {finding.rule_id}
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-sky-500/20 text-sky-400">
                {finding.category}
              </span>
            </div>
            <h2 className="text-lg font-bold text-white">{finding.title}</h2>
            <p className="text-xs font-mono text-slate-400 mt-1">Location: {finding.location}</p>
          </div>

          {/* Classification & Confidence Explanation */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Deterministic Severity:</span>
              <span className="font-mono font-bold text-rose-400 uppercase">{finding.severity}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Confidence Tier:</span>
              <span className="font-mono font-bold text-amber-400 uppercase">{finding.confidence}</span>
            </div>
            {finding.cwe && (
              <div className="flex justify-between">
                <span className="text-slate-400">Classification:</span>
                <span className="font-mono text-slate-300">{finding.cwe}</span>
              </div>
            )}
          </div>

          {/* Observed Evidence */}
          <div>
            <h4 className="text-xs font-mono uppercase font-bold text-slate-300 mb-2 flex items-center gap-1.5">
              <Code2 className="w-4 h-4 text-sky-400" />
              Observed Evidence
            </h4>
            <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-200 overflow-x-auto">
              {JSON.stringify(evidenceData, null, 2)}
            </pre>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-surface-border bg-slate-900/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-mono font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
