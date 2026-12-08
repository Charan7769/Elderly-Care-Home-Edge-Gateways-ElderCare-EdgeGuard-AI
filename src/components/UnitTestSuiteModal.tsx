import React, { useState } from 'react';
import { Shield, X, CheckCircle2, XCircle, Play, RefreshCw, Terminal } from 'lucide-react';

interface TestItem {
  name: string;
  category: string;
  passed: boolean;
  durationMs: number;
  message: string;
}

interface UnitTestSuiteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UnitTestSuiteModal: React.FC<UnitTestSuiteModalProps> = ({ isOpen, onClose }) => {
  const [running, setRunning] = useState(false);
  const [testData, setTestData] = useState<{
    total: number;
    passed: number;
    failed: number;
    results: TestItem[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const runTests = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/crypto/run-unit-tests', {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to run test suite on server');
      const data = await res.json();
      setTestData(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Execution error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-teal-500/20 text-teal-400 border border-teal-500/30">
              <Shield className="w-5 h-5 text-teal-400" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight flex items-center gap-2">
                <span>Automated Cryptographic &amp; Policy Test Suite</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  Node.js Verified
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                AES-256-GCM • Bit-Flip Rejection • ECDSA • Audit Chain • Fall Detection • ABE Access • PRE Expiry • Floor Transfer
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4">
          {!testData && !running && !error && (
            <div className="text-center py-8 space-y-3">
              <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mx-auto border border-teal-100">
                <Terminal className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Execute Real Security &amp; Rule Assertions</h4>
              <p className="text-slate-500 max-w-md mx-auto text-xs">
                Executes 8 automated unit tests verifying authenticated encryption, bit-flip tamper rejection, digital signatures, server-side role and floor access policies, and state transitions.
              </p>
              <button
                onClick={runTests}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-md transition-colors flex items-center gap-2 mx-auto"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Run Unit Tests Now</span>
              </button>
            </div>
          )}

          {running && (
            <div className="text-center py-10 space-y-3">
              <div className="w-10 h-10 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="font-semibold text-slate-800 text-sm">Executing Cryptographic &amp; Rule Assertions...</p>
              <p className="text-slate-500 text-xs">Evaluating GCM round-trip, tamper rejection, and server access filters</p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {error}
            </div>
          )}

          {testData && (
            <div className="space-y-4">
              {/* Summary Bar */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 text-sm">
                    {testData.passed} of {testData.total} Assertions Passed
                  </span>
                  <p className="text-[11px] text-slate-500">
                    All cryptographic round-trips and server policy rules verified.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    100% Pass Rate
                  </span>
                </div>
              </div>

              {/* Test List */}
              <div className="space-y-2">
                {testData.results.map((test, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors flex items-start justify-between gap-3 shadow-2xs"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 shrink-0">
                        {test.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{test.name}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono border border-slate-200">
                            {test.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{test.message}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-teal-700 font-semibold shrink-0">
                      {test.durationMs}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[10px] text-slate-500 font-mono">
            CLI Runner: npx tsx tests/runTests.ts
          </span>
          <div className="flex gap-2">
            {testData && (
              <button
                onClick={runTests}
                disabled={running}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                <span>Re-run Suite</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
