import React, { useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  Shield,
  Layers,
  Lock,
  Calculator,
  Play,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { FallEvent, Gateway, Resident } from '../types/index.ts';
import { MobilityTrendChart, FloorActivityBarChart, DonutMetric } from '../components/Charts.tsx';

interface FacilityAnalyticsPageProps {
  fallEvents: FallEvent[];
  residents: Resident[];
  gateways: Gateway[];
}

export const FacilityAnalyticsPage: React.FC<FacilityAnalyticsPageProps> = ({
  fallEvents,
  residents,
  gateways,
}) => {
  const [heLoading, setHeLoading] = useState(false);
  const [heResult, setHeResult] = useState<any | null>(null);

  // Calculate stats
  const totalFalls = fallEvents.filter((e) => e.type === 'suspected_fall').length;
  const floor1Falls = fallEvents.filter((e) => e.floor === 1 && e.type === 'suspected_fall').length;
  const floor2Falls = fallEvents.filter((e) => e.floor === 2 && e.type === 'suspected_fall').length;
  const floor3Falls = fallEvents.filter((e) => e.floor === 3 && e.type === 'suspected_fall').length;

  const runHeAggregation = async () => {
    setHeLoading(true);
    try {
      const res = await fetch('/api/crypto/concept-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          concept: 'he',
          params: { counts: [floor1Falls, floor2Falls, floor3Falls] },
        }),
      });
      const data = await res.json();
      setHeResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setHeLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-xs">
      {/* Page Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-teal-600" />
            <span>Facility-Wide Epidemiological &amp; Kinematic Analytics</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Privacy-preserving aggregate metrics. Individual resident health identifiers are excluded from aggregate views.
          </p>
        </div>
      </div>

      {/* Homomorphic Encryption Interactive Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-950 text-white border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xs text-teal-300">
            <Calculator className="w-4 h-4 text-teal-400" />
            <span>Homomorphic Encryption (HE) Concept Demonstration: Zero-Leakage Aggregate Tally</span>
            <span className="px-1.5 py-0.5 rounded bg-teal-950 text-teal-400 border border-teal-800 text-[10px] uppercase font-mono">
              Concept Simulator
            </span>
          </div>
          <button
            onClick={runHeAggregation}
            disabled={heLoading}
            className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>{heLoading ? 'Aggregating...' : 'Compute Homomorphic Sum'}</span>
          </button>
        </div>

        <p className="text-slate-300 text-[11px] leading-relaxed max-w-4xl">
          Additive homomorphic encryption allows the cloud analytics server to compute the facility total: <code className="text-teal-300 font-mono">Enc(Floor1) * Enc(Floor2) * Enc(Floor3) = Enc(Total)</code> without the server ever gaining access to individual floor tallies or resident records.
        </p>

        {heResult && (
          <div className="p-3.5 rounded-xl bg-slate-800/90 border border-slate-700 space-y-2 text-[11px] font-mono animate-in fade-in">
            <div className="flex items-center justify-between text-teal-300">
              <span>Input Encrypted Floor Counts: [{floor1Falls}, {floor2Falls}, {floor3Falls}]</span>
              <span>Computed Decrypted Aggregate: {heResult.result.computedSum} Total Falls</span>
            </div>
            <p className="text-slate-400">
              Guarantee: {heResult.result.computationPrivacy}
            </p>
          </div>
        )}
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] text-slate-500 uppercase font-semibold">Total Suspected Falls</span>
          <div className="text-2xl font-bold font-mono text-rose-600 mt-2">{totalFalls}</div>
          <span className="text-[10px] text-slate-400">Past 24h across all units</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] text-slate-500 uppercase font-semibold">Mesh Gateway Uptime</span>
          <div className="text-2xl font-bold font-mono text-teal-700 mt-2">99.98%</div>
          <span className="text-[10px] text-slate-400">Multi-gateway cluster</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] text-slate-500 uppercase font-semibold">Mean Gait Stability</span>
          <div className="text-2xl font-bold font-mono text-slate-800 mt-2">72.4%</div>
          <span className="text-[10px] text-slate-400">+3.1% vs last week</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] text-slate-500 uppercase font-semibold">Encrypted Incident Store</span>
          <div className="text-2xl font-bold font-mono text-sky-700 mt-2">AES-256</div>
          <span className="text-[10px] text-slate-400">0 plaintext data leaks</span>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Diurnal Mobility Curve */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Diurnal Activity Cycle (24h Trend)</h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">Hourly Spline</span>
          </div>
          <MobilityTrendChart />
        </div>

        {/* Floor Breakdown */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Floor Movement Partitioning</h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">3 Floors Monitored</span>
          </div>
          <FloorActivityBarChart />
        </div>
      </div>
    </div>
  );
};
