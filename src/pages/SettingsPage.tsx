import React, { useState } from 'react';
import {
  Sliders,
  Server,
  Radio,
  RotateCcw,
  Save,
  CheckCircle2,
  AlertTriangle,
  Shield,
  UserCheck,
  Cpu
} from 'lucide-react';
import { Gateway, SystemSettings, UserRole } from '../types/index.ts';

interface SettingsPageProps {
  gateways: Gateway[];
  currentRole: UserRole;
  settings: SystemSettings;
  onSwitchRole: (role: UserRole) => void;
  onToggleGatewayOffline: (gwId: string) => void;
  onResetSimulation: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  gateways,
  currentRole,
  settings,
  onSwitchRole,
  onToggleGatewayOffline,
  onResetSimulation,
}) => {
  const [accelThreshold, setAccelThreshold] = useState(settings.accelerationThresholdG || 2.8);
  const [immobilityThreshold, setImmobilityThreshold] = useState(settings.immobilityDurationThresholdSec || 15);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSaveParameters = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/settings/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accelerationThresholdG: accelThreshold,
          immobilityDurationThresholdSec: immobilityThreshold,
        }),
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto text-xs">
      {/* Page Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Sliders className="w-5 h-5 text-teal-600" />
            <span>Edge Mesh &amp; Algorithm Configuration</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Adjust edge gateway fall detection parameters, offline queuing modes, and active demo roles.
          </p>
        </div>
      </div>

      {/* Role Access Credentials Switcher */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-sky-600" />
          <span>Active Simulation Role (Enforces Server Authorization)</span>
        </h3>
        <p className="text-slate-500 text-[11px]">
          Switching roles dynamically re-evaluates server-side Attribute-Based Encryption (ABE) access rules and floor filters.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {[
            { id: 'admin', label: 'Administrator', desc: 'Unrestricted clinical access to Floor 1, 2, 3 and crypto enclave.' },
            { id: 'nurse_floor_2', label: 'Nurse - Floor 2', desc: 'Restricted to Floor 2 residents. Blocked from Floor 1 & 3 raw records.' },
            { id: 'nurse_floor_3', label: 'Nurse - Floor 3', desc: 'Restricted to Floor 3 residents. Blocked from Floor 1 & 2 raw records.' },
            { id: 'family_member', label: 'Family Member', desc: 'Strictly restricted to authorized PRE shares. Zero raw telemetry.' },
          ].map((r) => {
            const isSelected = currentRole === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onSwitchRole(r.id as UserRole)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-teal-50 border-teal-600 text-slate-900 shadow-xs'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold">{r.label}</span>
                  {isSelected && <span className="w-2 h-2 rounded-full bg-teal-600"></span>}
                </div>
                <p className="text-[11px] text-slate-500">{r.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Edge Gateways & Offline Mode Testing */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Server className="w-4 h-4 text-teal-600" />
              <span>Edge Gateway Cluster &amp; Offline Queue Control</span>
            </h3>
            <p className="text-slate-500 text-[11px]">
              Toggling a gateway to offline puts it into island mode: incoming packets buffer in local edge NVRAM queue until restored.
            </p>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          {gateways.map((gw) => {
            const isOffline = gw.status === 'offline';
            return (
              <div
                key={gw.id}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{gw.name}</span>
                    <span className="font-mono text-[10px] text-slate-400">({gw.id})</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1 font-mono">
                    <span>Floor {gw.floor}</span>
                    <span>•</span>
                    <span>Processed Today: {gw.eventsProcessedToday}</span>
                    <span>•</span>
                    <span>Queued: <strong className={gw.queuedEventsCount > 0 ? 'text-amber-600' : 'text-slate-700'}>{gw.queuedEventsCount}</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono ${
                    isOffline
                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}>
                    {gw.status}
                  </span>

                  <button
                    type="button"
                    onClick={() => onToggleGatewayOffline(gw.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors ${
                      isOffline
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {isOffline ? 'Restore Gateway' : 'Simulate Offline'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Fall Detection Algorithm Kinematic Thresholds */}
      <form onSubmit={handleSaveParameters} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Cpu className="w-4 h-4 text-rose-600" />
          <span>Baseline Fall Detection Algorithm Parameters</span>
        </h3>
        <p className="text-slate-500 text-[11px]">
          Configure tri-axial resultant acceleration magnitude cutoff and required stillness duration.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="font-bold text-slate-800 flex items-center justify-between">
              <span>Peak Deceleration Threshold</span>
              <span className="font-mono text-teal-700">{accelThreshold}g</span>
            </label>
            <input
              type="range"
              min="1.8"
              max="4.5"
              step="0.1"
              value={accelThreshold}
              onChange={(e) => setAccelThreshold(parseFloat(e.target.value))}
              className="w-full accent-teal-600"
            />
            <span className="text-[10px] text-slate-400">Default: 2.8g (Standard geriatric impact baseline)</span>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800 flex items-center justify-between">
              <span>Post-Impact Immobility Threshold</span>
              <span className="font-mono text-teal-700">{immobilityThreshold}s</span>
            </label>
            <input
              type="range"
              min="5"
              max="45"
              step="1"
              value={immobilityThreshold}
              onChange={(e) => setImmobilityThreshold(parseInt(e.target.value, 10))}
              className="w-full accent-teal-600"
            />
            <span className="text-[10px] text-slate-400">Default: 15 seconds (Stillness confirmation window)</span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <span className="text-slate-400 text-[11px]">
            {savedSuccess && <span className="text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Parameters updated across all edge gateways</span>}
          </span>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5 shadow-2xs"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Detection Thresholds</span>
          </button>
        </div>
      </form>

      {/* Simulation Reset */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
        <div>
          <h4 className="font-bold text-slate-900 text-xs">Reset All Synthetic Data</h4>
          <p className="text-slate-500 text-[11px]">
            Restores 12 fictional residents, initial fall events, family shares, and Genesis audit hash.
          </p>
        </div>
        <button
          onClick={onResetSimulation}
          className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold flex items-center gap-1.5 text-xs"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
          <span>Reset Simulation</span>
        </button>
      </div>

      {/* Demonstration Disclaimer Footer */}
      <div className="p-4 rounded-xl bg-slate-100 text-slate-500 text-[11px] leading-relaxed border border-slate-200">
        <strong>Demonstration Simulation Environment:</strong> ElderCare EdgeGuard AI is an interactive portfolio demonstration designed to illustrate privacy-preserving architectures, edge computing simulation, and role-based access control in geriatric care. Not certified as medical diagnostic software or hardware.
      </div>
    </div>
  );
};
