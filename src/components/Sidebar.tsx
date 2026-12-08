import React from 'react';
import {
  LayoutDashboard,
  Activity,
  AlertTriangle,
  Users,
  Shield,
  Share2,
  BarChart3,
  ScrollText,
  Sliders,
  HeartPulse,
  Radio,
  Server
} from 'lucide-react';
import { UserRole } from '../types/index.ts';

export type NavPage =
  | 'overview'
  | 'monitoring'
  | 'fall_events'
  | 'residents'
  | 'security_center'
  | 'family_sharing'
  | 'analytics'
  | 'audit_logs'
  | 'settings';

interface SidebarProps {
  currentPage: NavPage;
  onSelectPage: (page: NavPage) => void;
  currentRole: UserRole;
  suspectedFallsCount: number;
  healthyGatewaysCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onSelectPage,
  currentRole,
  suspectedFallsCount,
  healthyGatewaysCount,
}) => {
  const navItems: Array<{
    id: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | string;
    badgeColor?: string;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'monitoring', label: 'Live Monitoring', icon: Activity, badge: 'LIVE', badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' },
    {
      id: 'fall_events',
      label: 'Fall Events',
      icon: AlertTriangle,
      badge: suspectedFallsCount > 0 ? suspectedFallsCount : undefined,
      badgeColor: 'bg-rose-500 text-white font-bold',
    },
    { id: 'residents', label: 'Residents', icon: Users },
    { id: 'security_center', label: 'Security Center', icon: Shield, badge: 'AUDITED', badgeColor: 'bg-teal-500/20 text-teal-300 border border-teal-500/30' },
    { id: 'family_sharing', label: 'Family Sharing', icon: Share2 },
    { id: 'analytics', label: 'Facility Analytics', icon: BarChart3 },
    { id: 'audit_logs', label: 'Audit Logs', icon: ScrollText },
    { id: 'settings', label: 'Settings', icon: Sliders },
  ];

  const getRoleDisplayName = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return 'Chief Medical Officer / Admin';
      case 'nurse_floor_2':
        return 'Staff Nurse - Floor 2 (Assisted)';
      case 'nurse_floor_3':
        return 'Staff Nurse - Floor 3 (Indep)';
      case 'family_member':
        return 'Family Member (Restricted View)';
      default:
        return role;
    }
  };

  return (
    <aside className="w-64 bg-slate-950 text-slate-300 flex flex-col border-r border-slate-800/80 shrink-0 select-none">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-600 to-sky-600 flex items-center justify-center text-white shadow-lg shadow-teal-900/30 ring-1 ring-white/20">
            <HeartPulse className="w-5 h-5 text-teal-100 animate-pulse" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-tight flex items-center gap-1.5">
              EdgeGuard <span className="text-teal-400 font-mono text-xs px-1.5 py-0.5 rounded bg-teal-950 border border-teal-800">AI</span>
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">ElderCare Smart Mesh</p>
          </div>
        </div>

        {/* Current Role Indicator */}
        <div className="mt-3.5 p-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs">
          <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-semibold">
            <span>Active Session Role</span>
            <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping"></span>
          </div>
          <div className="font-medium text-slate-200 truncate flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-teal-400 shrink-0"></span>
            <span className="truncate">{getRoleDisplayName(currentRole)}</span>
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <div className="px-3 pb-1 text-[10px] font-semibold text-slate-300 uppercase tracking-wider">
          Clinical Operations
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectPage(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-teal-600 to-teal-700 text-white shadow-md shadow-teal-900/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/70'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${item.badgeColor}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Edge System Health Footer */}
      <div className="p-3.5 border-t border-slate-800/80 bg-slate-950/60 text-xs">
        <div className="flex items-center justify-between text-slate-400 mb-2">
          <span className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-teal-400" />
            <span className="text-[11px] font-medium">Edge Gateways</span>
          </span>
          <span className="font-mono text-[11px] text-teal-300 font-semibold">{healthyGatewaysCount}/4 Healthy</span>
        </div>
        <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
          <div
            className="bg-gradient-to-r from-teal-500 to-emerald-400 h-1.5 rounded-full"
            style={{ width: `${(healthyGatewaysCount / 4) * 100}%` }}
          ></div>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-300">
          <span className="flex items-center gap-1">
            <Server className="w-3 h-3 text-slate-400" />
            <span>NVRAM Queue: 0</span>
          </span>
          <span className="text-teal-400 font-mono">TLS 1.3 Active</span>
        </div>
      </div>
    </aside>
  );
};
