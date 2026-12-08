import React from 'react';
import { ShieldCheck, Info, Cpu, Lock } from 'lucide-react';

export const DemonstrationBanner: React.FC = () => {
  return (
    <div className="bg-slate-900 text-slate-200 border-b border-slate-800 text-xs px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-inner">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30 tracking-wide text-[11px] uppercase">
          <Cpu className="w-3.5 h-3.5 text-teal-400 animate-pulse" />
          Demonstration Mode
        </span>
        <span className="text-slate-300 hidden md:inline">
          EdgeGuard AI uses synthetic elder sensor telemetry & local edge gateway simulation.
        </span>
        <span className="text-slate-400">
          No real patient data or physical hardware required. Non-diagnostic decision support.
        </span>
      </div>

      <div className="flex items-center gap-3 text-slate-400 text-[11px]">
        <div className="flex items-center gap-1">
          <Lock className="w-3 h-3 text-teal-400" />
          <span>Real AES-256-GCM & ECDSA Active</span>
        </div>
        <span className="text-slate-700">•</span>
        <div className="flex items-center gap-1">
          <ShieldCheck className="w-3 h-3 text-sky-400" />
          <span>Server Role/Floor Enforcement</span>
        </div>
      </div>
    </div>
  );
};
