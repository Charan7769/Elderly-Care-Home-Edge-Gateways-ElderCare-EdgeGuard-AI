import React, { useState } from 'react';
import { AlertOctagon, X, MapPin, ShieldAlert, Check } from 'lucide-react';
import { Resident, UserRole } from '../types/index.ts';

interface EmergencyBreakGlassModalProps {
  resident: Resident;
  currentRole?: UserRole;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedResident: Resident) => void;
}

export const EmergencyBreakGlassModal: React.FC<EmergencyBreakGlassModalProps> = ({
  resident,
  currentRole,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [reason, setReason] = useState('Suspected acute fall / unresponsive telemetry');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUnlock = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/residents/${resident.id}/emergency-unlock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(currentRole ? { 'X-User-Role': currentRole } : {}),
        },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to authorize break-glass emergency unlock.');
      }
      const data = await res.json();
      onSuccess(data.resident);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unlock failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-rose-300 max-w-lg w-full overflow-hidden">
        {/* Urgent Header */}
        <div className="p-4 bg-gradient-to-r from-rose-600 to-rose-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-white/20">
              <AlertOctagon className="w-5 h-5 text-white animate-bounce" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight">Clinical Emergency Break-Glass</h3>
              <p className="text-xs text-rose-100">Unlock High-Precision Spatial Coordinates</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Privacy Minimization Notice */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              Privacy Minimization Policy Notice
            </span>
            <p className="text-slate-600 leading-relaxed text-[11px]">
              During routine operations, resident location is coarsened to broad facility zones (e.g., &ldquo;{resident.roomCoarse}&rdquo;) to protect resident dignity and minimize surveillance. Unlocking centimeter-level indoor BLE beacon coordinates requires clinical emergency justification and generates an immutable, tamper-evident audit record.
            </p>
          </div>

          {/* Resident Details */}
          <div className="grid grid-cols-2 gap-2 p-3 rounded-lg bg-slate-100 text-slate-800">
            <div>
              <span className="text-slate-500 text-[10px] uppercase">Resident Pseudonym</span>
              <p className="font-bold">{resident.alias}</p>
            </div>
            <div>
              <span className="text-slate-500 text-[10px] uppercase">ID &amp; Floor</span>
              <p className="font-mono font-semibold">{resident.id} ({resident.floorName})</p>
            </div>
          </div>

          {/* Reason Selection */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800">Clinical Emergency Justification</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
            >
              <option value="Suspected acute fall / unresponsive telemetry">Suspected acute fall / unresponsive telemetry</option>
              <option value="Rapid deceleration impact followed by stillness">Rapid deceleration impact followed by stillness</option>
              <option value="Critical vitals alert / bradycardia spike">Critical vitals alert / bradycardia spike</option>
              <option value="Memory care wandering into restricted stairwell">Memory care wandering into restricted stairwell</option>
            </select>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[10px] text-slate-500 font-mono">
            Signed Audit Entry: BREAKGLASS_AUTH
          </span>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              disabled={loading}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-white"
            >
              Cancel
            </button>
            <button
              onClick={handleUnlock}
              disabled={loading}
              className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5 shadow-md shadow-rose-900/20"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{loading ? 'Authorizing...' : 'Authorize Break-Glass'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
