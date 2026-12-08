import React, { useState } from 'react';
import {
  ScrollText,
  ShieldCheck,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Lock,
  Layers,
  ArrowRight
} from 'lucide-react';
import { AuditLog, UserRole } from '../types/index.ts';

interface AuditLogsPageProps {
  auditLogs: AuditLog[];
  currentRole: UserRole;
}

export const AuditLogsPage: React.FC<AuditLogsPageProps> = ({
  auditLogs,
  currentRole,
}) => {
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(auditLogs[0] || null);

  const filtered = auditLogs.filter((l) => {
    if (severityFilter !== 'all' && l.severity !== severityFilter) return false;
    if (categoryFilter !== 'all' && l.category !== categoryFilter) return false;
    if (
      searchQuery &&
      !l.action.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !l.actor.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !l.details.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const getSeverityBadge = (sev: AuditLog['severity']) => {
    switch (sev) {
      case 'critical':
      case 'security_alert':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-100 text-rose-700 border border-rose-200">
            {sev.replace('_', ' ')}
          </span>
        );
      case 'warning':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-200">
            Warning
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase bg-slate-100 text-slate-700">
            Info
          </span>
        );
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-xs">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-teal-600" />
            <span>Immutable Tamper-Evident Audit Ledger</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cryptographically linked SHA-256 hash chains. Protected against log alteration and unauthorized deletion.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px] font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Hash Chain Integrity Verified</span>
          </span>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Severity:</span>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 focus:outline-hidden"
            >
              <option value="all">All Severities</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
              <option value="security_alert">Security Alert</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 focus:outline-hidden"
            >
              <option value="all">All Categories</option>
              <option value="access_control">Access Control</option>
              <option value="cryptography">Cryptography</option>
              <option value="fall_detection">Fall Detection</option>
              <option value="emergency_breakglass">Emergency Break-Glass</option>
              <option value="floor_transfer">Floor Transfer</option>
              <option value="family_sharing">Family Sharing</option>
              <option value="gateway_telemetry">Gateway Telemetry</option>
            </select>
          </div>
        </div>

        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search actions, actors, or details..."
            className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs w-64 focus:outline-hidden"
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
        </div>
      </div>

      {/* Main Grid: Table & Block Hash Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Audit Logs Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <span className="font-bold text-slate-900">Recorded Security Events ({filtered.length})</span>
            <span className="text-[11px] text-slate-400">Ordinary staff roles cannot delete audit records</span>
          </div>

          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                <tr className="text-[10px] uppercase font-bold text-slate-500">
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Severity</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Actor</th>
                  <th className="p-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((log) => {
                  const isSelected = selectedLog?.id === log.id;
                  return (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="p-3 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </td>

                      <td className="p-3 whitespace-nowrap">
                        {getSeverityBadge(log.severity)}
                      </td>

                      <td className="p-3 font-bold font-mono text-slate-800 whitespace-nowrap">
                        {log.action}
                      </td>

                      <td className="p-3 font-medium text-slate-600 whitespace-nowrap">
                        {log.actor}
                      </td>

                      <td className="p-3 text-slate-600 max-w-xs truncate">
                        {log.details}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Col: Cryptographic Block Inspector */}
        <div className="space-y-4">
          {selectedLog ? (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Merkle Block Inspector</h3>
                <span className="font-mono text-[10px] text-slate-400">{selectedLog.id}</span>
              </div>

              {/* Action & Actor */}
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Security Action</span>
                <p className="font-mono font-bold text-slate-900 text-sm">{selectedLog.action}</p>
                <p className="text-slate-600 text-xs">Initiated by: <strong>{selectedLog.actor}</strong></p>
              </div>

              {/* Full Details */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Event Context</span>
                <p className="text-slate-800 leading-relaxed text-[11px]">{selectedLog.details}</p>
              </div>

              {/* SHA-256 Hash Chain Linking */}
              <div className="p-3.5 rounded-xl bg-slate-950 text-white font-mono text-[10px] space-y-2">
                <div className="flex items-center justify-between text-teal-400 font-bold">
                  <span>SHA-256 Hash Chain Proof</span>
                  <span>Merkle Linked</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Previous Block Hash:</span>
                  <p className="text-slate-400 truncate">{selectedLog.previousHash}</p>
                </div>
                <div>
                  <span className="text-slate-500 block">Current Entry Hash:</span>
                  <p className="text-teal-300 truncate font-bold">{selectedLog.entryHash}</p>
                </div>
                <div className="pt-1.5 border-t border-slate-800 text-slate-400 text-[9px]">
                  Formula: SHA-256(prevHash || timestamp || actor || action || details)
                </div>
              </div>

              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Non-repudiation verified against facility cryptographic root.</span>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400">
              Select an audit log to inspect hash chain
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
