import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  Wifi,
  Battery,
  Shield,
  Sparkles,
  Zap,
  RotateCcw,
  Radio,
  MapPin,
  Heart,
  ChevronRight,
  Filter,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Resident, UserRole } from '../types/index.ts';

interface LiveMonitoringPageProps {
  residents: Resident[];
  currentRole: UserRole;
  onSimulateEvent: (params: {
    residentId?: string;
    eventType: 'suspected_fall' | 'prolonged_inactivity' | 'disconnect_wearable' | 'sensor_burst' | 'normal_movement';
    forceG?: number;
    immobilitySec?: number;
  }) => void;
  onResetSimulation: () => void;
  onSelectResidentForAI: (res: Resident) => void;
  onOpenBreakGlass: (res: Resident) => void;
}

export const LiveMonitoringPage: React.FC<LiveMonitoringPageProps> = ({
  residents,
  currentRole,
  onSimulateEvent,
  onResetSimulation,
  onSelectResidentForAI,
  onOpenBreakGlass,
}) => {
  const [floorFilter, setFloorFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'fall' | 'inactivity'>('all');
  const [selectedResidentForEvent, setSelectedResidentForEvent] = useState<Resident | null>(null);

  const filteredResidents = residents.filter((r) => {
    if (floorFilter !== 'all' && r.floor.toString() !== floorFilter) return false;
    if (statusFilter === 'active' && r.deviceStatus !== 'active') return false;
    if (statusFilter === 'fall' && r.activityState !== 'suspected_fall') return false;
    if (statusFilter === 'inactivity' && r.activityState !== 'immobility') return false;
    return true;
  });

  const getActivityStateBadge = (state: Resident['activityState']) => {
    switch (state) {
      case 'suspected_fall':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-300 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
            Suspected Fall
          </span>
        );
      case 'immobility':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
            Prolonged Immobility
          </span>
        );
      case 'walking':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            Walking
          </span>
        );
      case 'sitting':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-sky-50 text-sky-700 border border-sky-200">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
            Sitting
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
            Resting
          </span>
        );
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Page Header with Real-Time Controls */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Live Mesh Telemetry Monitor</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200 font-semibold">
              {filteredResidents.length} Residents Monitored
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Wearable IMU accelerometers, pulse sensors, and coarse Bluetooth beacon localization.
          </p>
        </div>

        {/* Global Simulation Control Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onSimulateEvent({ eventType: 'suspected_fall' })}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
            title="Simulate random acute 3.4g fall"
          >
            <Zap className="w-3.5 h-3.5 fill-white" />
            <span>Simulate Fall</span>
          </button>
          <button
            onClick={() => onSimulateEvent({ eventType: 'prolonged_inactivity' })}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
            title="Simulate 28s motionless state"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Prolonged Inactivity</span>
          </button>
          <button
            onClick={() => onSimulateEvent({ eventType: 'disconnect_wearable' })}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-medium text-xs flex items-center gap-1.5 transition-colors"
            title="Simulate lost wearable heartbeat"
          >
            <Wifi className="w-3.5 h-3.5 text-slate-400" />
            <span>Disconnect Wearable</span>
          </button>
          <button
            onClick={() => onSimulateEvent({ eventType: 'sensor_burst' })}
            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Sensor Burst</span>
          </button>
          <button
            onClick={onResetSimulation}
            className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-600 text-xs"
            title="Reset simulation data"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        {/* Floor Filter */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            onClick={() => setFloorFilter('all')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              floorFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Floors
          </button>
          <button
            onClick={() => setFloorFilter('1')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              floorFilter === '1' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Floor 1 (Memory Care)
          </button>
          <button
            onClick={() => setFloorFilter('2')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              floorFilter === '2' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Floor 2 (Assisted Living)
          </button>
          <button
            onClick={() => setFloorFilter('3')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              floorFilter === '3' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Floor 3 (Independent Living)
          </button>
        </div>

        {/* State Filter */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs focus:outline-hidden"
          >
            <option value="all">All States</option>
            <option value="active">Active Only</option>
            <option value="fall">Suspected Falls</option>
            <option value="inactivity">Immobility</option>
          </select>
        </div>
      </div>

      {/* Residents Telemetry Grid */}
      {filteredResidents.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
          <Shield className="w-8 h-8 text-slate-400 mx-auto" />
          <h4 className="font-bold text-slate-800 text-sm">No Residents Visible Under Current Policy</h4>
          <p className="text-slate-500 text-xs max-w-md mx-auto">
            {currentRole === 'family_member'
              ? 'Family members have restricted access and cannot browse the raw resident directory. Use the Family Sharing tab to view authorized summaries.'
              : 'No residents matched the selected floor and status filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredResidents.map((res) => {
            const isFall = res.activityState === 'suspected_fall';
            return (
              <div
                key={res.id}
                className={`bg-white rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden ${
                  isFall
                    ? 'border-rose-400 ring-2 ring-rose-400/40 shadow-lg shadow-rose-100'
                    : 'border-slate-200 hover:border-slate-300 shadow-2xs hover:shadow-xs'
                }`}
              >
                {/* Card Top */}
                <div className="p-4 space-y-3">
                  {/* Title & Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm tracking-tight">{res.alias}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono mt-0.5">
                        <span>{res.id}</span>
                        <span>•</span>
                        <span>Age {res.ageRange}</span>
                      </div>
                    </div>
                    {getActivityStateBadge(res.activityState)}
                  </div>

                  {/* Coarse Location Pill */}
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">{res.roomCoarse}</span>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 shrink-0">
                      Floor {res.floor}
                    </span>
                  </div>

                  {/* High-Precision Emergency Coordinates if Unlocked */}
                  {res.emergencyUnlocked && res.roomPrecise && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] space-y-1">
                      <div className="flex items-center justify-between font-bold text-rose-800">
                        <span className="flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-rose-600" />
                          Emergency Coordinates Unlocked
                        </span>
                        <span className="font-mono text-[10px]">{res.roomPrecise.roomNumber}</span>
                      </div>
                      <p className="text-slate-700 font-mono text-[10px]">
                        {res.roomPrecise.zone} • {res.roomPrecise.coordinates}
                      </p>
                    </div>
                  )}

                  {/* Vitals Telemetry Row */}
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 text-[11px]">
                    <div className="p-2 rounded-lg bg-slate-50 text-center">
                      <span className="text-slate-400 block text-[10px]">Heart Rate</span>
                      <span className="font-mono font-bold text-slate-800 flex items-center justify-center gap-1">
                        <Heart className="w-3 h-3 text-rose-500 fill-rose-500" />
                        {res.heartRate} bpm
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 text-center">
                      <span className="text-slate-400 block text-[10px]">Mobility</span>
                      <span className="font-mono font-bold text-teal-700">{res.mobilityScore}%</span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 text-center">
                      <span className="text-slate-400 block text-[10px]">Battery</span>
                      <span className="font-mono font-bold text-slate-800 flex items-center justify-center gap-1">
                        <Battery className="w-3 h-3 text-slate-500" />
                        {res.battery}%
                      </span>
                    </div>
                  </div>

                  {/* Gateway Link & Last Seen */}
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span className="flex items-center gap-1">
                      <Radio className="w-3 h-3 text-teal-500" />
                      {res.gatewayId}
                    </span>
                    <span>RSSI: {res.signalRssi} dBm</span>
                  </div>
                </div>

                {/* Card Action Footer */}
                <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onSelectResidentForAI(res)}
                    className="flex-1 py-1.5 px-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                  >
                    <Sparkles className="w-3 h-3 text-teal-600" />
                    <span>AI Note</span>
                  </button>

                  <button
                    onClick={() => onSimulateEvent({ residentId: res.id, eventType: 'suspected_fall' })}
                    className="py-1.5 px-2.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-slate-200 hover:border-rose-300 text-xs font-semibold flex items-center gap-1 transition-colors"
                    title="Simulate 3.4g impact for this specific resident"
                  >
                    <Zap className="w-3 h-3 text-rose-500" />
                    <span>Fall</span>
                  </button>

                  <button
                    onClick={() => onOpenBreakGlass(res)}
                    className="py-1.5 px-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium"
                    title="Unlock high-precision indoor location"
                  >
                    <MapPin className="w-3 h-3 text-slate-500" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
