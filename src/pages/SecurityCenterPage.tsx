import React, { useState } from 'react';
import {
  Shield,
  Lock,
  KeyRound,
  FileCheck2,
  Terminal,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Zap,
  Play,
  Server,
  Layers,
  Database,
  Search,
  EyeOff,
  Cpu
} from 'lucide-react';
import { UserRole } from '../types/index.ts';

interface SecurityCenterPageProps {
  currentRole: UserRole;
  onOpenTestModal: () => void;
}

export const SecurityCenterPage: React.FC<SecurityCenterPageProps> = ({
  currentRole,
  onOpenTestModal,
}) => {
  // Real AES-256-GCM interactive state
  const [aesInput, setAesInput] = useState('{"residentId":"RES-8492-F1","heartRate":76,"gaitStability":"Normal"}');
  const [aesEncrypted, setAesEncrypted] = useState<{
    ciphertext: string;
    iv: string;
    authTag: string;
  } | null>(null);
  const [aesDecrypted, setAesDecrypted] = useState<string | null>(null);
  const [aesTamperFailed, setAesTamperFailed] = useState(false);
  const [aesLoading, setAesLoading] = useState(false);

  // Concept Simulators state
  const [activeConceptTab, setActiveConceptTab] = useState<
    'abe' | 'ibe' | 'pre' | 'fe' | 'honey' | 'sse' | 'he' | 'puf'
  >('abe');
  const [conceptResult, setConceptResult] = useState<any | null>(null);
  const [conceptLoading, setConceptLoading] = useState(false);

  // Concept parameter states
  const [honeyPinInput, setHoneyPinInput] = useState('1234');
  const [sseKeywordInput, setSseKeywordInput] = useState('fall');
  const [ibeRecipientInput, setIbeRecipientInput] = useState('care-gateway@floor2.eldercare.local');

  // Real AES-256-GCM Encrypt
  const handleAesEncrypt = async () => {
    setAesLoading(true);
    setAesTamperFailed(false);
    try {
      const res = await fetch('/api/crypto/aes-gcm/encrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plaintext: aesInput }),
      });
      const data = await res.json();
      setAesEncrypted(data.result);
      setAesDecrypted(null);
    } catch (err) {
      console.error(err);
    } finally {
      setAesLoading(false);
    }
  };

  // Real AES-256-GCM Decrypt (tamperBit true or false)
  const handleAesDecrypt = async (tamper: boolean) => {
    if (!aesEncrypted) return;
    setAesLoading(true);
    setAesTamperFailed(false);
    try {
      const res = await fetch('/api/crypto/aes-gcm/decrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ciphertext: aesEncrypted.ciphertext,
          iv: aesEncrypted.iv,
          authTag: aesEncrypted.authTag,
          tamperBit: tamper,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setAesTamperFailed(true);
        setAesDecrypted(null);
      } else {
        setAesDecrypted(data.plaintext);
        setAesTamperFailed(false);
      }
    } catch (err) {
      setAesTamperFailed(true);
      setAesDecrypted(null);
    } finally {
      setAesLoading(false);
    }
  };

  // Run Concept Simulator
  const runConceptSim = async (concept: string, params: any = {}) => {
    setConceptLoading(true);
    try {
      const res = await fetch('/api/crypto/concept-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ concept, params }),
      });
      const data = await res.json();
      setConceptResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setConceptLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-xs">
      {/* Top Banner: Cryptographic Truth & Honesty Guarantee */}
      <div className="p-5 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-base tracking-tight text-white flex items-center gap-1.5">
              <Shield className="w-5 h-5 text-teal-400" />
              ElderCare Security &amp; Cryptography Center
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
            Distinguishes <strong className="text-emerald-400">audited real Node.js cryptographic primitives</strong> (AES-256-GCM, SHA-256, HMAC, ECDSA) from <strong className="text-sky-400">mathematical concept simulators</strong> (ABE, IBE, PRE, FE, Honey, SSE, HE, PUF). Secrets are maintained exclusively server-side.
          </p>
        </div>

        <button
          onClick={onOpenTestModal}
          className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-2 shadow-sm transition-colors text-xs"
        >
          <Terminal className="w-4 h-4 text-teal-200" />
          <span>Run 8-Point Test Suite</span>
        </button>
      </div>

      {/* CIA Triad Live Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Confidentiality */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-teal-600" />
              Confidentiality
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
              AES-256-GCM
            </span>
          </div>
          <p className="text-slate-600 text-[11px] leading-relaxed">
            Health records encrypted at rest using audited 256-bit symmetric keys with 96-bit CSPRNG IVs. Coarse zoning masks exact indoor coordinates during normal operation.
          </p>
        </div>

        {/* Integrity */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-sky-600" />
              Integrity &amp; Non-Repudiation
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-sky-50 text-sky-700 border border-sky-200 font-mono">
              ECDSA P-256 / SHA-256
            </span>
          </div>
          <p className="text-slate-600 text-[11px] leading-relaxed">
            Wearable telemetry packets and fall events carry digital signatures verified by the edge gateway. Audit log ledger implements tamper-evident SHA-256 hash chains.
          </p>
        </div>

        {/* Availability */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
              <Server className="w-4 h-4 text-amber-600" />
              Availability &amp; Resilience
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-200 font-mono">
              Edge Island Queue
            </span>
          </div>
          <p className="text-slate-600 text-[11px] leading-relaxed">
            Floor gateways buffer sensor packets in encrypted local NVRAM queues during network disconnects. Aux failover gateway maintains multi-floor mesh reliability.
          </p>
        </div>
      </div>

      {/* SECTION 1: Real AES-256-GCM Interactive Lab */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600" />
              <span>Real Audited AES-256-GCM Authenticated Encryption &amp; Decryption</span>
            </h3>
            <p className="text-slate-500 text-xs mt-0.5">
              Uses standard Node.js crypto module with 128-bit authentication tag validation.
            </p>
          </div>
          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-[10px] uppercase border border-emerald-300">
            Real Node.js Crypto
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Plaintext & Encryption */}
          <div className="space-y-2">
            <label className="font-bold text-slate-800 block">Plaintext Elder Telemetry Payload</label>
            <textarea
              rows={3}
              value={aesInput}
              onChange={(e) => setAesInput(e.target.value)}
              className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px] bg-slate-50 text-slate-900 focus:outline-hidden"
            />
            <button
              onClick={handleAesEncrypt}
              disabled={aesLoading}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5 shadow-2xs"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Encrypt with AES-256-GCM</span>
            </button>
          </div>

          {/* Ciphertext & Decrypt Controls */}
          <div className="space-y-2">
            <label className="font-bold text-slate-800 block">Ciphertext, Nonce (IV), &amp; AuthTag</label>
            {aesEncrypted ? (
              <div className="p-3 rounded-lg bg-slate-950 text-slate-300 font-mono text-[10px] space-y-1">
                <div><strong className="text-teal-400">Ciphertext:</strong> {aesEncrypted.ciphertext.slice(0, 48)}...</div>
                <div><strong className="text-sky-400">IV (96-bit):</strong> {aesEncrypted.iv}</div>
                <div><strong className="text-amber-400">AuthTag (128-bit):</strong> {aesEncrypted.authTag}</div>
              </div>
            ) : (
              <div className="p-6 rounded-lg bg-slate-100 text-slate-400 text-center">
                Click &ldquo;Encrypt with AES-256-GCM&rdquo; to generate encrypted record
              </div>
            )}

            {aesEncrypted && (
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => handleAesDecrypt(false)}
                  disabled={aesLoading}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1 text-[11px]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Verify &amp; Decrypt Plaintext</span>
                </button>

                <button
                  onClick={() => handleAesDecrypt(true)}
                  disabled={aesLoading}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold flex items-center gap-1 text-[11px]"
                  title="Alters 1 bit in ciphertext to verify that GCM authentication tag immediately aborts"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Tamper Test (Bit-Flip Rejection)</span>
                </button>
              </div>
            )}

            {aesDecrypted && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-mono text-[11px]">
                <strong>Decrypted Plaintext Verified:</strong>
                <p className="mt-1">{aesDecrypted}</p>
              </div>
            )}

            {aesTamperFailed && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 font-mono text-[11px] space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-rose-700">
                  <XCircle className="w-4 h-4 text-rose-600" />
                  <span>Authenticated Decryption Failed: Tamper Detected!</span>
                </div>
                <p className="text-[10px] text-slate-600">
                  Node.js threw <code className="text-rose-700">ERR_CRYPTO_AUTH_TAG_MISMATCH</code>. Ciphertext alteration was intercepted before parsing.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: Advanced Cryptographic Concept Simulators */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-600" />
              <span>Interactive Cryptographic Concept Simulators</span>
            </h3>
            <p className="text-slate-500 text-xs mt-0.5">
              Simulated models for advanced schemes with explicit limitation disclaimers.
            </p>
          </div>
          <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-mono font-bold text-[10px] uppercase border border-sky-300">
            Concept Simulators
          </span>
        </div>

        {/* Concept Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
          {[
            { id: 'abe', label: 'ABE (Attribute-Based)' },
            { id: 'ibe', label: 'IBE (Identity-Based)' },
            { id: 'pre', label: 'PRE (Proxy Re-Encryption)' },
            { id: 'fe', label: 'FE (Functional Encryption)' },
            { id: 'honey', label: 'Honey Encryption (PIN)' },
            { id: 'sse', label: 'SSE (Searchable Sym)' },
            { id: 'he', label: 'HE (Homomorphic)' },
            { id: 'puf', label: 'PUF (Silicon Identity)' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveConceptTab(tab.id as any);
                setConceptResult(null);
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors ${
                activeConceptTab === tab.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Selected Concept Interactive Playground */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
          {/* ABE Playground */}
          {activeConceptTab === 'abe' && (
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Ciphertext-Policy Attribute-Based Encryption (CP-ABE)</h4>
                  <p className="text-slate-500 text-[11px]">
                    Evaluates policy: <code className="text-teal-700 font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200">(Role: Nurse AND Floor: Floor2) OR Role: Administrator</code> against active user credentials.
                  </p>
                </div>
                <button
                  onClick={() => runConceptSim('abe', { role: currentRole, floor: currentRole === 'nurse_floor_2' ? 2 : currentRole === 'nurse_floor_3' ? 3 : undefined })}
                  disabled={conceptLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Evaluate with Current Role ({currentRole})</span>
                </button>
              </div>
            </div>
          )}

          {/* IBE Playground */}
          {activeConceptTab === 'ibe' && (
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Identity-Based Encryption (IBE)</h4>
                  <p className="text-slate-500 text-[11px]">
                    Recipient public key is direct string identifier without digital certificates.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={ibeRecipientInput}
                  onChange={(e) => setIbeRecipientInput(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono flex-1 bg-white"
                />
                <button
                  onClick={() => runConceptSim('ibe', { identity: ibeRecipientInput })}
                  disabled={conceptLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Derive Key &amp; Encrypt</span>
                </button>
              </div>
            </div>
          )}

          {/* PRE Playground */}
          {activeConceptTab === 'pre' && (
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Proxy Re-Encryption (PRE)</h4>
                  <p className="text-slate-500 text-[11px]">
                    Transforms resident ciphertext C<sub>A</sub> into family ciphertext C<sub>B</sub> using re-encryption key rk<sub>A&rarr;B</sub> without decrypting to plaintext.
                  </p>
                </div>
                <button
                  onClick={() => runConceptSim('pre')}
                  disabled={conceptLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Simulate PRE Re-Encryption</span>
                </button>
              </div>
            </div>
          )}

          {/* FE Playground */}
          {activeConceptTab === 'fe' && (
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Functional Encryption (FE)</h4>
                  <p className="text-slate-500 text-[11px]">
                    Permits server to compute inner product &lang;x, w&rang; (fall severity index) without learning private vector coordinates.
                  </p>
                </div>
                <button
                  onClick={() => runConceptSim('fe', { accelMagnitude: 3.4, impactJerk: 2.1, immobilitySec: 18, postureDeltaDeg: 82 })}
                  disabled={conceptLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Evaluate Functional Inner Product</span>
                </button>
              </div>
            </div>
          )}

          {/* Honey Encryption Playground */}
          {activeConceptTab === 'honey' && (
            <div className="space-y-3">
              <div>
                <h4 className="font-bold text-slate-900 text-xs">Honey Encryption Concept</h4>
                <p className="text-slate-500 text-[11px]">
                  Brute forcing wrong PINs produces plausible decoy vitals rather than an error, denying attackers the knowledge of when a guess succeeded!
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Enter PIN Guess (Correct PIN is &ldquo;7429&rdquo;):</span>
                <input
                  type="text"
                  maxLength={4}
                  value={honeyPinInput}
                  onChange={(e) => setHoneyPinInput(e.target.value)}
                  className="w-20 px-2 py-1 rounded border border-slate-300 font-mono text-center font-bold bg-white"
                />
                <button
                  onClick={() => runConceptSim('honey', { pin: honeyPinInput })}
                  disabled={conceptLoading}
                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold"
                >
                  Test Decryption Guess
                </button>
              </div>
            </div>
          )}

          {/* SSE Playground */}
          {activeConceptTab === 'sse' && (
            <div className="space-y-3">
              <div>
                <h4 className="font-bold text-slate-900 text-xs">Searchable Symmetric Encryption (SSE)</h4>
                <p className="text-slate-500 text-[11px]">
                  Derives search trapdoor token T<sub>w</sub> to query encrypted posting index.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={sseKeywordInput}
                  onChange={(e) => setSseKeywordInput(e.target.value)}
                  className="px-3 py-1.5 rounded border border-slate-300 text-xs font-mono bg-white"
                />
                <button
                  onClick={() => runConceptSim('sse', { keyword: sseKeywordInput })}
                  disabled={conceptLoading}
                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold"
                >
                  Generate Trapdoor &amp; Search
                </button>
              </div>
            </div>
          )}

          {/* HE Playground */}
          {activeConceptTab === 'he' && (
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Homomorphic Encryption (HE) Aggregation</h4>
                  <p className="text-slate-500 text-[11px]">
                    Computes sum of floor fall tallies in ciphertext space: Enc(m<sub>1</sub>) &times; Enc(m<sub>2</sub>) = Enc(m<sub>1</sub> + m<sub>2</sub>).
                  </p>
                </div>
                <button
                  onClick={() => runConceptSim('he', { counts: [3, 2, 1] })}
                  disabled={conceptLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Execute Homomorphic Tally</span>
                </button>
              </div>
            </div>
          )}

          {/* PUF Playground */}
          {activeConceptTab === 'puf' && (
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">Silicon Physically Unclonable Function (PUF)</h4>
                  <p className="text-slate-500 text-[11px]">
                    Challenge-Response Pairs (CRPs) derived from microscopic hardware manufacturing variations.
                  </p>
                </div>
                <button
                  onClick={() => runConceptSim('puf', { deviceId: 'DEV-W9101', challenge: 'CHALLENGE_SEED_0x9A4F' })}
                  disabled={conceptLoading}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Challenge Silicon Circuit</span>
                </button>
              </div>
            </div>
          )}

          {/* Simulator Output Box */}
          {conceptResult && (
            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="font-bold text-slate-900 text-xs">{conceptResult.conceptName} Execution Trace</span>
                <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-medium">
                  {conceptResult.isRealImplementation ? 'Real' : 'Concept Simulator (Disclosed)'}
                </span>
              </div>

              {/* Execution Steps */}
              <div className="space-y-2">
                {conceptResult.executionSteps.map((s: any) => (
                  <div key={s.step} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                    <div className="font-bold text-slate-800 text-[11px]">
                      Step {s.step}: {s.title}
                    </div>
                    <p className="text-slate-600 text-[11px]">{s.description}</p>
                    <pre className="p-2 rounded bg-slate-900 text-teal-300 font-mono text-[10px] overflow-x-auto">
                      {JSON.stringify(s.data, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>

              {/* Limitation Notice */}
              <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-[11px] text-slate-600">
                <strong>Limitation Notice:</strong> {conceptResult.limitationNotice}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
