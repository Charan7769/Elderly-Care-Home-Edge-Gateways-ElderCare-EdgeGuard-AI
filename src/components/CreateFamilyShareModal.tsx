import React, { useState, useEffect } from 'react';
import { Share2, X, Clock, ShieldCheck, KeyRound } from 'lucide-react';
import { Resident, FamilyShare, UserRole } from '../types/index.ts';

interface CreateFamilyShareModalProps {
  residents: Resident[];
  initialResidentId?: string;
  currentRole: UserRole;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (share: FamilyShare) => void;
}

export const CreateFamilyShareModal: React.FC<CreateFamilyShareModalProps> = ({
  residents,
  initialResidentId,
  currentRole,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [selectedResidentId, setSelectedResidentId] = useState(
    initialResidentId || residents[0]?.id || ''
  );
  const [recipientEmail, setRecipientEmail] = useState('family.member@eldercare.local');
  const [durationHours, setDurationHours] = useState(24);
  const [summarySnippet, setSummarySnippet] = useState(
    'Daily mobility status: High (82%). Steady gait during morning stroll in central lounge. No gait abnormalities or fall incidents recorded in last 24h.'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync selected resident and safe note when modal opens or resident list updates
  useEffect(() => {
    if (!isOpen) return;

    if (initialResidentId && residents.some((r) => r.id === initialResidentId)) {
      setSelectedResidentId(initialResidentId);
      const r = residents.find((res) => res.id === initialResidentId);
      if (r) {
        setSummarySnippet(
          `Daily mobility status: ${r.mobilityScore}%. Stable gait observed in ${r.roomCoarse}. Zero acute fall incidents recorded in last 24h.`
        );
      }
    } else if (residents.length > 0 && (!selectedResidentId || !residents.some((r) => r.id === selectedResidentId))) {
      setSelectedResidentId(residents[0].id);
      const r = residents[0];
      setSummarySnippet(
        `Daily mobility status: ${r.mobilityScore}%. Stable gait observed in ${r.roomCoarse}. Zero acute fall incidents recorded in last 24h.`
      );
    }
  }, [isOpen, initialResidentId, residents, selectedResidentId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResidentId) {
      setError('Please select an authorized resident.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/family-shares/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Role': currentRole,
          ...(currentRole === 'admin' ? { 'X-Admin-Key': 'eldercare-production-admin-enclave-key' } : {}),
        },
        body: JSON.stringify({
          residentId: selectedResidentId,
          recipientEmail: recipientEmail.trim(),
          durationHours: Number(durationHours),
          summarySnippet: summarySnippet.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || `Server error (HTTP ${res.status}): Failed to create family share grant`);
      }

      if (data.share) {
        onSuccess(data.share);
        onClose();
      } else {
        throw new Error('Malformed server response: missing share payload');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Share creation failed');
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
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight">Issue Family Sharing Grant</h3>
              <p className="text-xs text-slate-300">Privacy-Preserving Proxy Re-Encryption (PRE) Workflow</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Resident Select */}
          <div className="space-y-1">
            <label className="font-bold text-slate-800">Select Monitored Resident</label>
            {residents.length === 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
                No authorized residents available for active role ({currentRole}).
              </div>
            ) : (
              <select
                value={selectedResidentId}
                onChange={(e) => {
                  setSelectedResidentId(e.target.value);
                  const r = residents.find((res) => res.id === e.target.value);
                  if (r) {
                    setSummarySnippet(
                      `Daily mobility status: ${r.mobilityScore}%. Stable gait observed in ${r.roomCoarse}. Zero acute fall incidents recorded in last 24h.`
                    );
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
              >
                {residents.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.alias} ({r.id}) - {r.floorName}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Recipient Email */}
          <div className="space-y-1">
            <label className="font-bold text-slate-800">Authorized Family Member Recipient</label>
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
              placeholder="e.g. daughter@family.local"
            />
          </div>

          {/* Expiry Duration */}
          <div className="space-y-1">
            <label className="font-bold text-slate-800 flex items-center justify-between">
              <span>Grant Expiry Duration</span>
              <span className="text-slate-500 font-normal">{durationHours} Hours</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[6, 24, 48, 168].map((h) => (
                <button
                  type="button"
                  key={h}
                  onClick={() => setDurationHours(h)}
                  className={`p-2 rounded-lg border text-center font-semibold transition-all cursor-pointer ${
                    durationHours === h
                      ? 'bg-teal-50 border-teal-600 text-teal-800'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  {h === 168 ? '7 Days' : `${h}h`}
                </button>
              ))}
            </div>
          </div>

          {/* Redacted Safe Summary Preview */}
          <div className="space-y-1">
            <label className="font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
              <span>Redacted Health Summary (Privacy-Shielded)</span>
            </label>
            <textarea
              rows={3}
              value={summarySnippet}
              onChange={(e) => setSummarySnippet(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 resize-none"
            />
            <p className="text-[10px] text-slate-500">
              Raw sensor streams, heart rate spikes, and high-precision coordinates are automatically excluded from the family view.
            </p>
          </div>

          {/* PRE Explanation Box */}
          <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-100 flex items-start gap-2.5 text-[11px] text-teal-950">
            <KeyRound className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-teal-900">Proxy Re-Encryption (PRE) Simulation:</span>
              <p className="text-slate-600 mt-0.5">
                Simulates an end-to-end PRE re-encryption token rk<sub>A&rarr;B</sub> where proxy gateways can transform ciphertext without decrypting resident data. Real-time expiry, access counts, and clinical revocations are cryptographically enforced and audited server-side.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* Footer */}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || residents.length === 0}
              className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{loading ? 'Creating Grant...' : 'Issue Signed Grant'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
