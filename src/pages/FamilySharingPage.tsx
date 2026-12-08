import React, { useState } from 'react';
import {
  Share2,
  Lock,
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Plus,
  AlertTriangle,
  History,
  KeyRound,
  Eye,
  Trash2
} from 'lucide-react';
import { FamilyShare, Resident, UserRole } from '../types/index.ts';

interface FamilySharingPageProps {
  familyShares: FamilyShare[];
  residents: Resident[];
  currentRole: UserRole;
  onOpenCreateShareModal: () => void;
  onRevokeShare: (shareId: string) => void;
}

export const FamilySharingPage: React.FC<FamilySharingPageProps> = ({
  familyShares,
  residents,
  currentRole,
  onOpenCreateShareModal,
  onRevokeShare,
}) => {
  const [accessTestResult, setAccessTestResult] = useState<any | null>(null);
  const [accessTestingId, setAccessTestingId] = useState<string | null>(null);

  const isNurseOrAdmin = currentRole === 'admin' || currentRole.startsWith('nurse');

  const handleTestAccess = async (shareId: string) => {
    setAccessTestingId(shareId);
    setAccessTestResult(null);
    try {
      const res = await fetch(`/api/family-shares/${shareId}/access`);
      const data = await res.json();
      setAccessTestResult({ status: res.status, ...data });
    } catch (err: unknown) {
      setAccessTestResult({ status: 500, error: err instanceof Error ? err.message : 'Access failed' });
    } finally {
      setAccessTestingId(null);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-xs">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Share2 className="w-5 h-5 text-teal-600" />
            <span>Family Sharing &amp; Proxy Re-Encryption (PRE) Gateway</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Issue short-lived, privacy-redacted mobility summaries to authorized next-of-kin with automated revocation.
          </p>
        </div>

        {isNurseOrAdmin && (
          <button
            onClick={onOpenCreateShareModal}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-2 shadow-2xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Issue New Family Grant</span>
          </button>
        )}
      </div>

      {/* Honest PRE Architectural Explanation Box */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-950 text-white border border-slate-800 space-y-2">
        <div className="flex items-center gap-2 font-bold text-xs text-teal-300">
          <KeyRound className="w-4 h-4 text-teal-400" />
          <span>Cryptographic Proxy Re-Encryption (PRE) Concept Simulation</span>
          <span className="px-1.5 py-0.5 rounded bg-teal-950 text-teal-400 border border-teal-800 text-[10px] font-mono">
            Concept Simulator
          </span>
        </div>
        <p className="text-slate-300 text-[11px] leading-relaxed max-w-3xl">
          In a true PRE architecture, wearable health data encrypted under resident public key <code className="text-teal-300">pk_A</code> is delegated to family member <code className="text-teal-300">pk_B</code> via re-encryption key <code className="text-teal-300">rk_A&rarr;B</code>. The edge gateway transforms the ciphertext without decrypting to plaintext. Here, the workflow and server-side expiry are enforced cryptographically and audited.
        </p>
      </div>

      {/* Active Shares Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-slate-900">Active &amp; Historical Family Grants ({familyShares.length})</span>
          <span className="text-[11px] text-slate-400">Enforces server-side expiration &amp; revocation</span>
        </div>

        {familyShares.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            No family sharing grants issued yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                  <th className="p-3">Resident</th>
                  <th className="p-3">Recipient</th>
                  <th className="p-3">PRE Token ID</th>
                  <th className="p-3">Expires At</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Access Count</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {familyShares.map((share) => {
                  const isExpired = new Date(share.expiresAt).getTime() < Date.now();
                  const isRevoked = share.isRevoked;
                  const isActive = !isExpired && !isRevoked;

                  return (
                    <tr key={share.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-3">
                        <span className="font-bold text-slate-900 block">{share.residentAlias}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{share.residentId}</span>
                      </td>

                      <td className="p-3">
                        <span className="font-medium text-slate-800">{share.recipientEmail}</span>
                        <span className="text-[10px] text-slate-400 block">Granted by {share.grantedBy}</span>
                      </td>

                      <td className="p-3 font-mono text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                          {share.preCiphertextToken}
                        </span>
                      </td>

                      <td className="p-3 font-mono text-[11px]">
                        <span className={isExpired ? 'text-rose-600 font-bold' : 'text-slate-600'}>
                          {new Date(share.expiresAt).toLocaleDateString()} {new Date(share.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      <td className="p-3">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Active Grant
                          </span>
                        ) : isRevoked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            Revoked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-600" />
                            Expired
                          </span>
                        )}
                      </td>

                      <td className="p-3 font-mono font-bold text-slate-800">
                        {share.accessCount} visits
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleTestAccess(share.id)}
                            disabled={accessTestingId === share.id}
                            className="px-2 py-1 rounded bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold border border-teal-200 flex items-center gap-1"
                            title="Simulate family member clicking link"
                          >
                            <Eye className="w-3 h-3 text-teal-600" />
                            <span>Test Access</span>
                          </button>

                          {isActive && isNurseOrAdmin && (
                            <button
                              onClick={() => onRevokeShare(share.id)}
                              className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200"
                              title="Immediately revoke access"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Access Simulation Result Inspector */}
      {accessTestResult && (
        <div className={`p-4 rounded-2xl border space-y-2 animate-in fade-in ${
          accessTestResult.success ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50/70 border-rose-200'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`font-bold text-xs flex items-center gap-1.5 ${
              accessTestResult.success ? 'text-emerald-800' : 'text-rose-800'
            }`}>
              {accessTestResult.success ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Family Portal Access Verified (HTTP 200 OK)</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Access Denied by Server Policy (HTTP {accessTestResult.status})</span>
                </>
              )}
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              Verified at {new Date().toLocaleTimeString()}
            </span>
          </div>

          {accessTestResult.success ? (
            <div className="p-3 rounded-xl bg-white border border-emerald-200 text-slate-800 space-y-1">
              <div className="font-bold text-slate-900">{accessTestResult.residentAlias} — Authorized Family Note:</div>
              <p className="text-slate-700 leading-relaxed text-[11px]">{accessTestResult.summarySnippet}</p>
              <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                <span>PRE Re-encryption Token: {accessTestResult.preCiphertextToken}</span>
                <span>Visits: {accessTestResult.accessCount}</span>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-white border border-rose-200 text-rose-800 font-medium text-[11px]">
              {accessTestResult.error}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
