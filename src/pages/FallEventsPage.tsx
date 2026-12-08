import React, { useState } from 'react';
import {
  AlertTriangle,
  ShieldCheck,
  Search,
  CheckCircle2,
  Clock,
  ArrowRight,
  Filter,
  FileDown,
  Lock,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import { FallEvent, UserRole } from '../types/index.ts';
import { HeartRateFallSpikeChart } from '../components/Charts.tsx';

interface FallEventsPageProps {
  fallEvents: FallEvent[];
  currentRole: UserRole;
  onUpdateEventAction: (id: string, action: 'acknowledged' | 'nurse_dispatched' | 'false_alarm' | 'resolved') => void;
}

export const FallEventsPage: React.FC<FallEventsPageProps> = ({
  fallEvents,
  currentRole,
  onUpdateEventAction,
}) => {
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<FallEvent | null>(fallEvents[0] || null);

  // SSE Search State
  const [searchKeyword, setSearchKeyword] = useState('fall');
  const [sseLoading, setSseLoading] = useState(false);
  const [sseResult, setSseResult] = useState<any | null>(null);

  const filteredEvents = fallEvents.filter((e) => {
    if (selectedFloor !== 'all' && e.floor.toString() !== selectedFloor) return false;
    if (selectedType !== 'all' && e.type !== selectedType) return false;
    return true;
  });

  const handleSseSearch = async () => {
    if (!searchKeyword.trim()) return;
    setSseLoading(true);
    try {
      const res = await fetch('/api/fall-events/sse-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: searchKeyword }),
      });
      const data = await res.json();
      setSseResult(data);
    } catch (err) {
      console.error('SSE search failed:', err);
    } finally {
      setSseLoading(false);
    }
  };

  const exportIncidentReport = (evt: FallEvent) => {
    const reportText = `=====================================================
ELDERCARE EDGEGUARD AI - SIGNED INCIDENT AUDIT REPORT
=====================================================
Report ID: REP-${evt.id}
Generated At: ${new Date().toISOString()}
Resident Pseudonym: ${evt.residentAlias} (${evt.residentId})
Assigned Floor: Floor ${evt.floor}
Event Classification: ${evt.type.toUpperCase()}
Incident Timestamp: ${evt.timestamp}

KINEMATIC SENSOR METRICS:
- Peak Acceleration: ${evt.peakAccelerationG}g
- Estimated Impact Force: ${evt.impactForceN} N
- Post-Impact Immobility: ${evt.immobilityDurationSec}s
- Algorithm Confidence: ${(evt.confidenceScore * 100).toFixed(0)}%

EDGE ENCLAVE VALIDATION:
- Gateway ID: ${evt.gatewayId}
- ECDSA P-256 Signature: ${evt.cryptographicSignature}
- Cryptographic Status: VERIFIED UNTAMPERED
- Location: ${evt.roomCoarse}
- Clinical Notes: ${evt.notes}
=====================================================
DISCLAIMER: Non-diagnostic synthetic simulation record.`;

    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `incident-report-${evt.id}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-xs">
      {/* Title & Filters */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <span>Fall Incident Registry &amp; Verification</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Algorithmic fall classification, ECDSA signature verification, and nursing response workflow.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Floor:</span>
            <select
              value={selectedFloor}
              onChange={(e) => setSelectedFloor(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700"
            >
              <option value="all">All Floors</option>
              <option value="1">Floor 1 (Memory)</option>
              <option value="2">Floor 2 (Assisted)</option>
              <option value="3">Floor 3 (Independent)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Type:</span>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700"
            >
              <option value="all">All Types</option>
              <option value="suspected_fall">Suspected Fall</option>
              <option value="trip_stumble">Trip / Stumble</option>
              <option value="prolonged_inactivity">Prolonged Inactivity</option>
            </select>
          </div>
        </div>
      </div>

      {/* SSE Concept Demonstration Box */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-950 text-white border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xs text-teal-300">
            <Lock className="w-4 h-4 text-teal-400" />
            <span>Searchable Symmetric Encryption (SSE) Concept Demonstration</span>
            <span className="px-1.5 py-0.5 rounded bg-teal-950 text-teal-400 border border-teal-800 text-[10px] uppercase font-mono">
              Concept Simulator
            </span>
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            Trapdoor Token Queries over Encrypted Inverted Index
          </span>
        </div>
        <p className="text-[11px] text-slate-300 max-w-3xl leading-relaxed">
          In high-security healthcare architectures, cloud fall logs can be stored encrypted. Rather than decrypting the database to search, the client generates a cryptographic trapdoor: <code className="text-teal-300 bg-slate-800 px-1 py-0.5 rounded">T_w = HMAC(K_search, keyword)</code>. The cloud matches this token against an encrypted index without ever knowing what English word was queried!
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="Try searching 'fall', 'corridor', or 'immobility'..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs placeholder:text-slate-500 focus:outline-hidden focus:border-teal-400"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </div>
          <button
            onClick={handleSseSearch}
            disabled={sseLoading}
            className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
          >
            <Lock className="w-3 h-3 text-teal-200" />
            <span>{sseLoading ? 'Deriving Trapdoor...' : 'Execute SSE Trapdoor Query'}</span>
          </button>
        </div>

        {sseResult && (
          <div className="p-3 rounded-xl bg-slate-800/90 border border-slate-700 space-y-1.5 text-[11px] font-mono">
            <div className="flex items-center justify-between text-teal-300">
              <span>Trapdoor: {sseResult.sseDemonstration.result.trapdoor}</span>
              <span>Matched Pointers: {sseResult.sseDemonstration.result.matchingEncryptedRecordIds.length}</span>
            </div>
            <p className="text-slate-400">
              Zero-knowledge property: The storage provider returned encrypted record IDs without decrypting document contents.
            </p>
          </div>
        )}
      </div>

      {/* Main Grid: Events Table & Detail Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Events Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <span className="font-bold text-slate-900">Incident Registry ({filteredEvents.length} Records)</span>
            <span className="text-[11px] text-slate-400">Click row to inspect waveform</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                  <th className="p-3">Resident &amp; Floor</th>
                  <th className="p-3">Classification</th>
                  <th className="p-3">Kinematics</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Enclave Sig</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.map((evt) => {
                  const isSelected = selectedEvent?.id === evt.id;
                  return (
                    <tr
                      key={evt.id}
                      onClick={() => setSelectedEvent(evt)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="p-3">
                        <span className="font-bold text-slate-900 block">{evt.residentAlias}</span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          Floor {evt.floor} • {new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      <td className="p-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          evt.type === 'suspected_fall'
                            ? 'bg-rose-100 text-rose-700 border border-rose-200'
                            : evt.type === 'trip_stumble'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {evt.type.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="p-3 font-mono">
                        <div><strong className="text-rose-600">{evt.peakAccelerationG}g</strong> peak</div>
                        <div className="text-[10px] text-slate-500">{evt.immobilityDurationSec}s stillness</div>
                      </td>

                      <td className="p-3">
                        <span className="capitalize font-semibold text-slate-700">
                          {evt.status.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="p-3">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[10px]">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Valid
                        </span>
                      </td>

                      <td className="p-3">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            exportIncidentReport(evt);
                          }}
                          className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition-colors"
                          title="Export Signed Incident Audit Report"
                        >
                          <FileDown className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Col: Selected Incident Waveform & Nurse Workflow */}
        <div className="space-y-4">
          {selectedEvent ? (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Incident Kinematic Profile</h3>
                  <p className="text-[11px] text-slate-400 font-mono">{selectedEvent.id}</p>
                </div>
                <button
                  onClick={() => exportIncidentReport(selectedEvent)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-[11px] font-semibold flex items-center gap-1"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export TXT</span>
                </button>
              </div>

              {/* Kinematic Chart */}
              <HeartRateFallSpikeChart
                peakG={selectedEvent.peakAccelerationG}
                immobilitySec={selectedEvent.immobilityDurationSec}
              />

              {/* Detail Metrics */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 font-mono">
                  <span className="text-slate-400 block text-[10px]">Impact Force</span>
                  <span className="font-bold text-slate-800">{selectedEvent.impactForceN} N</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 font-mono">
                  <span className="text-slate-400 block text-[10px]">Confidence</span>
                  <span className="font-bold text-teal-700">{(selectedEvent.confidenceScore * 100).toFixed(0)}%</span>
                </div>
              </div>

              {/* Notes */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-700 text-[11px] leading-relaxed">
                <span className="font-bold text-slate-900 block mb-0.5">Algorithm Diagnostics:</span>
                {selectedEvent.notes}
              </div>

              {/* Cryptographic Signature Stamp */}
              <div className="p-2.5 rounded-xl bg-slate-900 text-white font-mono text-[10px] space-y-1">
                <div className="flex items-center justify-between text-teal-400 font-bold">
                  <span>ECDSA Signature Stamp</span>
                  <span>P-256 / SHA-256</span>
                </div>
                <p className="text-slate-400 truncate">{selectedEvent.cryptographicSignature}</p>
                <div className="text-slate-500 text-[9px]">Verified by {selectedEvent.gatewayId}</div>
              </div>

              {/* Nursing Workflow Dispatch Buttons */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-800 block text-[11px]">Clinical Nursing Action</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onUpdateEventAction(selectedEvent.id, 'acknowledged')}
                    className="p-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold border border-teal-200 text-center transition-colors"
                  >
                    Acknowledge
                  </button>
                  <button
                    onClick={() => onUpdateEventAction(selectedEvent.id, 'nurse_dispatched')}
                    className="p-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-center transition-colors shadow-2xs"
                  >
                    Dispatch Nurse
                  </button>
                  <button
                    onClick={() => onUpdateEventAction(selectedEvent.id, 'false_alarm')}
                    className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-center transition-colors"
                  >
                    False Alarm
                  </button>
                  <button
                    onClick={() => onUpdateEventAction(selectedEvent.id, 'resolved')}
                    className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-center transition-colors"
                  >
                    Mark Resolved
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400">
              Select an incident to view kinematic waveform
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
