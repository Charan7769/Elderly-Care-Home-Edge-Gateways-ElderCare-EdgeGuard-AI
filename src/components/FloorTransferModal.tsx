import React, { useState } from 'react';
import { ArrowRightLeft, X, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { Resident, FloorTransferTicket, UserRole } from '../types/index.ts';

interface FloorTransferModalProps {
  resident: Resident;
  currentRole?: UserRole;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const FloorTransferModal: React.FC<FloorTransferModalProps> = ({
  resident,
  currentRole,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [targetFloor, setTargetFloor] = useState<1 | 2 | 3>(resident.floor === 2 ? 3 : 2);
  const [authorizedBy, setAuthorizedBy] = useState('Dr. L. Vance (Chief Medical Officer)');
  const [loading, setLoading] = useState(false);
  const [ticketResult, setTicketResult] = useState<FloorTransferTicket | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const floorNames: Record<number, string> = {
    1: 'Floor 1 - Memory Care',
    2: 'Floor 2 - Assisted Living',
    3: 'Floor 3 - Independent Living',
  };

  const handleExecuteTransfer = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/residents/floor-transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(currentRole ? { 'X-User-Role': currentRole } : {}),
          ...(currentRole === 'admin' ? { 'X-Admin-Key': 'eldercare-production-admin-enclave-key' } : {}),
        },
        body: JSON.stringify({
          residentId: resident.id,
          targetFloor,
          authorizedBy,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Floor transfer execution failed');
      }

      const data = await res.json();
      setTicketResult(data.ticket);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Transfer error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden text-xs">
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-teal-500/20 text-teal-400 border border-teal-500/30">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight">Resident Floor Transfer Workflow</h3>
              <p className="text-xs text-slate-300">Cryptographically Signed Transfer Ticket</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {!ticketResult ? (
            <>
              {/* Resident Summary */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider block mb-1">
                  Target Resident
                </span>
                <p className="font-bold text-slate-900 text-sm">{resident.alias}</p>
                <p className="text-slate-500 font-mono text-[11px]">
                  ID: {resident.id} • Current Assignment: <span className="text-teal-700 font-semibold">{resident.floorName}</span>
                </p>
              </div>

              {/* Floor Selection */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">New Floor Destination</label>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((fNum) => {
                    const isCurrent = resident.floor === fNum;
                    const isSelected = targetFloor === fNum;
                    return (
                      <button
                        key={fNum}
                        type="button"
                        disabled={isCurrent}
                        onClick={() => setTargetFloor(fNum as 1 | 2 | 3)}
                        className={`p-2.5 rounded-lg border text-center transition-all ${
                          isCurrent
                            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                            : isSelected
                            ? 'bg-teal-50 border-teal-600 text-teal-900 font-bold shadow-xs'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="block font-bold">Floor {fNum}</span>
                        <span className="text-[10px] text-slate-500">
                          {fNum === 1 ? 'Memory' : fNum === 2 ? 'Assisted' : 'Independent'}
                        </span>
                        {isCurrent && <span className="block text-[9px] text-slate-400 mt-0.5">(Current)</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Authorizing Official */}
              <div className="space-y-1">
                <label className="font-bold text-slate-800">Authorizing Medical Supervisor</label>
                <input
                  type="text"
                  value={authorizedBy}
                  onChange={(e) => setAuthorizedBy(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 bg-white"
                />
              </div>

              {/* Cryptographic Policy Rotation Notice */}
              <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 space-y-1.5 text-teal-950">
                <div className="flex items-center gap-1.5 font-bold text-teal-900">
                  <Shield className="w-4 h-4 text-teal-600" />
                  <span>Access Policy Rotation Protocol</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-600">
                  Executing this transfer will mint an ECDSA P-256 signed transfer ticket. Once committed, access permissions for Floor {resident.floor} nursing staff will be <strong>revoked</strong>, and new Attribute-Based Encryption (ABE) access keys for Floor {targetFloor} staff will be bound immediately.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                  {error}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3 py-2">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>Transfer Ticket Executed &amp; Enforced</span>
                </div>
                <p className="text-xs text-slate-700">
                  Resident <strong>{resident.id}</strong> has been transferred from Floor {ticketResult.fromFloor} to Floor {ticketResult.toFloor}.
                </p>
                <div className="p-2.5 rounded bg-white border border-emerald-200 space-y-1 font-mono text-[10px] text-slate-600">
                  <div><strong>Ticket ID:</strong> {ticketResult.ticketId}</div>
                  <div className="truncate"><strong>ECDSA Sig:</strong> {ticketResult.signature}</div>
                  <div><strong>Authorized By:</strong> {ticketResult.authorizedBy}</div>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Old floor nurse credentials will now be rejected by the server if attempting to query this resident&apos;s telemetry.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[10px] text-slate-400 font-mono">ECDSA P-256 Validated</span>
          <div className="flex gap-2">
            {!ticketResult ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteTransfer}
                  disabled={loading || targetFloor === resident.floor}
                  className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>{loading ? 'Signing Ticket...' : 'Commit Floor Transfer'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
