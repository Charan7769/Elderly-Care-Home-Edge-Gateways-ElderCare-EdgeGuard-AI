import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  ChevronDown,
  Shield,
  Clock,
  Sparkles,
  Zap,
  RotateCcw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { UserRole } from '../types/index.ts';

interface HeaderProps {
  pageTitle: string;
  pageSubtitle?: string;
  currentRole: UserRole;
  onSwitchRole: (role: UserRole) => void;
  onQuickSimulate: (type: 'suspected_fall' | 'sensor_burst') => void;
  onResetSimulation: () => void;
  onOpenTestModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  pageTitle,
  pageSubtitle,
  currentRole,
  onSwitchRole,
  onQuickSimulate,
  onResetSimulation,
  onOpenTestModal,
}) => {
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const roles: Array<{ id: UserRole; label: string; desc: string; badge: string }> = [
    {
      id: 'admin',
      label: 'Administrator (Chief Medical Officer)',
      desc: 'Unrestricted clinical access to all floors (Floor 1, 2, 3) & security enclave.',
      badge: 'All Floors',
    },
    {
      id: 'nurse_floor_2',
      label: 'Staff Nurse (Floor 2 - Assisted Living)',
      desc: 'Enforces ABE policy: Access permitted strictly to Floor 2 residents.',
      badge: 'Floor 2 Only',
    },
    {
      id: 'nurse_floor_3',
      label: 'Staff Nurse (Floor 3 - Independent Living)',
      desc: 'Enforces ABE policy: Access permitted strictly to Floor 3 residents.',
      badge: 'Floor 3 Only',
    },
    {
      id: 'family_member',
      label: 'Family Member (Restricted Portal)',
      desc: 'Zero access to raw sensor telemetry or directory. Only permitted PRE shared summaries.',
      badge: 'Restricted Share',
    },
  ];

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 sticky top-0 z-20 shadow-xs">
      {/* Title & Context */}
      <div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
          {pageTitle}
        </h2>
        {pageSubtitle && (
          <p className="text-xs text-slate-500 font-normal">{pageSubtitle}</p>
        )}
      </div>

      {/* Header Actions */}
      <div className="flex items-center gap-3">
        {/* Quick Simulation Shortcuts */}
        <div className="hidden lg:flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs gap-1">
          <button
            onClick={() => onQuickSimulate('suspected_fall')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors shadow-2xs"
            title="Inject simulated 3.4g impact with 16s immobility"
          >
            <Zap className="w-3.5 h-3.5 text-rose-600 fill-rose-500" />
            <span>Simulate Fall</span>
          </button>
          <button
            onClick={() => onQuickSimulate('sensor_burst')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium text-slate-700 hover:bg-white hover:text-slate-900 transition-colors"
            title="Generate live wearable sensor burst"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            <span>Sensor Burst</span>
          </button>
          <button
            onClick={onResetSimulation}
            className="flex items-center gap-1 px-2 py-1.5 rounded-md font-medium text-slate-500 hover:text-slate-800 transition-colors"
            title="Reset simulation to initial state"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>

        {/* Live Clock */}
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 text-xs font-mono">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          <span>{currentTime || '00:00:00'}</span>
        </div>

        {/* Automated Cryptographic Test Suite Trigger */}
        <button
          onClick={onOpenTestModal}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-semibold transition-colors shadow-2xs"
          title="Run 8-point automated unit test suite"
        >
          <Shield className="w-3.5 h-3.5 text-teal-600" />
          <span className="hidden md:inline">Run Unit Tests</span>
          <span className="px-1.5 py-0.2 rounded bg-teal-200/60 text-teal-900 font-mono text-[10px]">8/8</span>
        </button>

        {/* Role Switcher Dropdown */}
        <div className="relative">
          <button
            onClick={() => setRoleMenuOpen(!roleMenuOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors shadow-sm"
          >
            <UserCheck className="w-3.5 h-3.5 text-teal-400" />
            <div className="text-left">
              <span className="block text-[10px] text-slate-400 leading-none">Role Access</span>
              <span className="font-semibold text-slate-100">
                {currentRole === 'admin'
                  ? 'Administrator'
                  : currentRole === 'nurse_floor_2'
                  ? 'Nurse Floor 2'
                  : currentRole === 'nurse_floor_3'
                  ? 'Nurse Floor 3'
                  : 'Family Member'}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
          </button>

          {roleMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setRoleMenuOpen(false)}
              ></div>
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 z-40 p-2 space-y-1">
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-900">Switch Simulated User Role</p>
                  <p className="text-[11px] text-slate-500">
                    Enforces server-side authorization policies, floor access filters, and view permissions.
                  </p>
                </div>
                {roles.map((r) => {
                  const isSelected = currentRole === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => {
                        onSwitchRole(r.id);
                        setRoleMenuOpen(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg text-xs transition-colors flex items-start gap-2.5 ${
                        isSelected
                          ? 'bg-teal-50 border border-teal-200 text-slate-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isSelected ? (
                          <CheckCircle2 className="w-4 h-4 text-teal-600" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-slate-300" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">{r.label}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{r.desc}</p>
                        <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 font-mono">
                          {r.badge}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
