import React, { useState } from 'react';
import { Sparkles, X, AlertTriangle, ShieldCheck, CheckCircle2, RefreshCw, FileText } from 'lucide-react';
import { Resident, AISummaryResponse, UserRole } from '../types/index.ts';

interface AISummaryModalProps {
  resident: Resident;
  currentRole?: UserRole;
  isOpen: boolean;
  onClose: () => void;
}

export const AISummaryModal: React.FC<AISummaryModalProps> = ({
  resident,
  currentRole,
  isOpen,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<AISummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const fetchSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/activity-summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(currentRole ? { 'X-User-Role': currentRole } : {}),
        },
        body: JSON.stringify({ residentId: resident.id }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to fetch AI activity summary');
      }
      const data: AISummaryResponse = await res.json();
      setSummary(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-900 to-slate-800 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-500/40 flex items-center justify-center text-teal-300">
              <Sparkles className="w-5 h-5 text-teal-400 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold flex items-center gap-2">
                <span>AI Clinical Activity Summary</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/40">
                  Gemini Server API
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                {resident.alias} ({resident.id}) • {resident.floorName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {!summary && !loading && !error && (
            <div className="text-center py-8 space-y-3">
              <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mx-auto border border-teal-100">
                <FileText className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Compile Synthesized Activity Context</h4>
              <p className="text-slate-500 max-w-md mx-auto text-xs">
                Queries server-side Gemini 3.8 Flash model with 24-hour synthetic telemetry, gait stability curves, and logged fall impact events for {resident.alias}.
              </p>
              <button
                onClick={fetchSummary}
                className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-md transition-colors flex items-center gap-2 mx-auto"
              >
                <Sparkles className="w-4 h-4 text-teal-200" />
                <span>Generate Clinical Summary</span>
              </button>
            </div>
          )}

          {loading && (
            <div className="text-center py-12 space-y-3">
              <div className="w-10 h-10 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="font-semibold text-slate-800 text-sm">Processing Longitudinal Telemetry with Gemini...</p>
              <p className="text-slate-500 text-xs">Evaluating gait variation, immobility thresholds, and environmental factors</p>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-2">
              <div className="flex items-center gap-2 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Error Compiling Summary</span>
              </div>
              <p className="text-xs text-rose-700">{error}</p>
              <button
                onClick={fetchSummary}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                Retry
              </button>
            </div>
          )}

          {summary && (
            <div className="space-y-4">
              {/* Executive Summary Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-xs tracking-tight uppercase">Executive Clinical Overview</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                    summary.riskAssessment === 'critical'
                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                      : summary.riskAssessment === 'elevated'
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}>
                    {summary.riskAssessment} Risk
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed text-xs">{summary.executiveSummary}</p>
              </div>

              {/* Detected Patterns */}
              <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-100 space-y-2">
                <span className="font-bold text-teal-950 text-xs tracking-tight uppercase flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  Detected Kinematic Patterns
                </span>
                <ul className="space-y-1.5">
                  {summary.detectedPatterns.map((pat, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-slate-700">
                      <span className="text-teal-600 font-bold">•</span>
                      <span>{pat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Recommendations */}
              <div className="p-4 rounded-xl bg-sky-50/60 border border-sky-100 space-y-2">
                <span className="font-bold text-sky-950 text-xs tracking-tight uppercase flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                  Recommended Human Review (Nursing Workflow)
                </span>
                <ul className="space-y-1.5">
                  {summary.humanReviewRecommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-slate-700">
                      <span className="text-sky-600 font-bold">→</span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Uncertainties & Caveats */}
              <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1.5">
                <span className="font-bold text-amber-900 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  Model Caveats & Sensor Uncertainties
                </span>
                <ul className="space-y-1 text-slate-600 text-[11px]">
                  {summary.uncertainties.map((unc, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-amber-500">•</span>
                      <span>{unc}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Disclaimer */}
              <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-[11px] text-slate-500 leading-snug">
                <strong>Non-Diagnostic Disclaimer:</strong> {summary.disclaimer} Source records analyzed: {summary.sourceEventCount}.
                {summary.isFallback && ' (Model fallback utilized: deterministic rule engine).'}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-mono">
            {summary?.generatedAt ? `Generated: ${new Date(summary.generatedAt).toLocaleTimeString()}` : ''}
          </span>
          <div className="flex gap-2">
            {summary && (
              <button
                onClick={fetchSummary}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-white text-xs font-medium flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                <span>Regenerate</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
