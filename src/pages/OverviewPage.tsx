import React from 'react';
import {
  Users,
  Activity,
  AlertTriangle,
  Radio,
  Clock,
  ShieldCheck,
  ChevronRight,
  Battery,
  Wifi,
  Sparkles,
  Zap,
  ArrowUpRight,
  CheckCircle2,
  Server
} from 'lucide-react';
import { Resident, FallEvent, Gateway, AuditLog, UserRole } from '../types/index.ts';
import { MobilityTrendChart, FloorActivityBarChart, DonutMetric } from '../components/Charts.tsx';
import { NavPage } from '../components/Sidebar.tsx';

interface OverviewPageProps {
  residents: Resident[];
  fallEvents: FallEvent[];
  gateways: Gateway[];
  auditLogs: AuditLog[];
  currentRole: UserRole;
  onNavigate: (page: NavPage) => void;
  onTriggerFall: () => void;
  onTriggerInactivity: () => void;
  onTriggerBurst: () => void;
  onSelectResidentForAI: (res: Resident) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  residents,
  fallEvents,
  gateways,
  auditLogs,
  currentRole,
  onNavigate,
  onTriggerFall,
  onTriggerInactivity,
  onTriggerBurst,
  onSelectResidentForAI,
}) => {
  const suspectedFalls = fallEvents.filter((e) => e.type === 'suspected_fall');
  const activeWearables = residents.filter((r) => r.deviceStatus === 'active');
  const healthyGateways = gateways.filter((g) => g.status === 'healthy');

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Role Notice Banner if Restricted */}
      {currentRole !== 'admin' && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 text-xs flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
            <span>
              <strong>Server Access Policy Active:</strong> Currently viewing as{' '}
              <span className="font-semibold">{currentRole}</span>. Telemetry and resident records outside your assigned scope are filtered server-side.
            </span>
          </div>
          <button
            onClick={() => onNavigate('security_center')}
            className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-medium hover:bg-sky-700 shrink-0 text-[11px]"
          >
            Inspect ABE Policy
          </button>
        </div>
      )}

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Monitored Residents */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Monitored Residents
            </span>
            <div className="p-2 rounded-xl bg-teal-50 text-teal-600">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">{residents.length}</span>
            <span className="text-xs font-medium text-teal-600">Enrolled In Mesh</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Pseudonymous IDs across 3 floors</p>
        </div>

        {/* Active Wearables */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Active Wearables
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">{activeWearables.length}</span>
            <span className="text-xs font-medium text-emerald-600">100% Online</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Silicon PUF authenticated</p>
        </div>

        {/* Suspected Falls Today */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Suspected Falls Today
            </span>
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-rose-600 font-mono">{suspectedFalls.length}</span>
            <span className="text-xs font-medium text-rose-600 px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200">
              Acute Alert
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Threshold: &gt;2.8g &amp; 15s stillness</p>
        </div>

        {/* Edge Gateways */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Healthy Gateways
            </span>
            <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
              <Radio className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {healthyGateways.length}/{gateways.length}
            </span>
            <span className="text-xs font-medium text-sky-600">Multi-Floor Redundant</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Local edge NVRAM queue active</p>
        </div>
      </div>

      {/* Main Grid: Activity Curves & Simulation Control Center */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: 24h Activity Graph & Floor Distribution */}
        <div className="lg:col-span-2 space-y-6">
          {/* 24-Hour Resident Mobility Trend */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Facility Mobility &amp; Gait Curve</h3>
                <p className="text-xs text-slate-500">
                  Aggregate diurnal movement intensity (Hourly spline interpolation)
                </p>
              </div>
              <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                24H Rolling Window
              </span>
            </div>
            <MobilityTrendChart />
          </div>

          {/* Floor-wise Facility Summary */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Floor-Wise Kinematic Distribution</h3>
                <p className="text-xs text-slate-500">Live mobility partition across facility units</p>
              </div>
              <button
                onClick={() => onNavigate('monitoring')}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
              >
                <span>View Floor Grid</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <FloorActivityBarChart />
          </div>

          {/* Quick Simulation Trigger Bar */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-950 text-white flex flex-wrap items-center justify-between gap-4 shadow-sm border border-slate-800">
            <div>
              <span className="font-bold text-xs flex items-center gap-1.5 text-teal-400">
                <Zap className="w-4 h-4 fill-teal-400" />
                Edge Sensor Telemetry Simulator
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Inject kinematic patterns to test baseline fall algorithms and edge gateway response.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onTriggerFall}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Simulate 3.4g Fall</span>
              </button>
              <button
                onClick={onTriggerInactivity}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Simulate Inactivity</span>
              </button>
              <button
                onClick={onTriggerBurst}
                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Sensor Burst</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Col: Recent Fall Timeline & Device Health */}
        <div className="space-y-6">
          {/* Recent Fall-Event Timeline */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-500" />
                <span>Recent Fall Incidents</span>
              </h3>
              <button
                onClick={() => onNavigate('fall_events')}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700"
              >
                See All
              </button>
            </div>

            <div className="space-y-2.5">
              {fallEvents.slice(0, 3).map((evt) => (
                <div
                  key={evt.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs">{evt.residentAlias}</span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 font-mono">
                      Impact: <strong className="text-rose-600">{evt.peakAccelerationG}g</strong>
                    </span>
                    <span className="text-slate-600 font-mono">
                      Stillness: <strong className="text-amber-600">{evt.immobilityDurationSec}s</strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/80 text-[10px]">
                    <span className="text-slate-500 truncate max-w-[140px]">{evt.roomCoarse}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                      ECDSA Verified
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Device Health & Edge Gateway Status */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Server className="w-4 h-4 text-sky-600" />
              <span>Edge Enclave Telemetry</span>
            </h3>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <DonutMetric percent={96} label="Wearable Battery Avg" sublabel="12 Devices Healthy" color="#0d9488" />
              <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div>
                  <span className="text-slate-400 block">Avg RSSI</span>
                  <span className="text-slate-800 font-bold">-56 dBm (Optimal)</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Decryption</span>
                  <span className="text-teal-700 font-bold">AES-256-GCM</span>
                </div>
              </div>
            </div>

            {/* Quick Resident Spotlight with AI Summary Action */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Clinical Spotlight (Floor 1 Memory Care)
              </span>
              {residents[0] && (
                <div className="p-3 rounded-xl border border-slate-200 bg-teal-50/40 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900 text-xs">{residents[0].alias}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Heart Rate: {residents[0].heartRate} bpm • Mobility: {residents[0].mobilityScore}%
                    </p>
                  </div>
                  <button
                    onClick={() => onSelectResidentForAI(residents[0])}
                    className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-[11px] flex items-center gap-1 shadow-2xs"
                  >
                    <Sparkles className="w-3 h-3 text-teal-200" />
                    <span>AI Note</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
