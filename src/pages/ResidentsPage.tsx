import React, { useState } from 'react';
import {
  Users,
  MapPin,
  Heart,
  Activity,
  ArrowRightLeft,
  Share2,
  Sparkles,
  AlertTriangle,
  Shield,
  Battery,
  Lock,
  Radio
} from 'lucide-react';
import { Resident, UserRole } from '../types/index.ts';

interface ResidentsPageProps {
  residents: Resident[];
  currentRole: UserRole;
  onSelectResidentForAI: (res: Resident) => void;
  onOpenBreakGlass: (res: Resident) => void;
  onOpenFloorTransfer: (res: Resident) => void;
  onOpenFamilyShare: (res: Resident) => void;
}

export const ResidentsPage: React.FC<ResidentsPageProps> = ({
  residents,
  currentRole,
  onSelectResidentForAI,
  onOpenBreakGlass,
  onOpenFloorTransfer,
  onOpenFamilyShare,
}) => {
  const [floorTab, setFloorTab] = useState<'all' | '1' | '2' | '3'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = residents.filter((r) => {
    if (floorTab !== 'all' && r.floor.toString() !== floorTab) return false;
    if (
      searchQuery &&
      !r.alias.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !r.id.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !r.roomCoarse.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-xs">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-teal-600" />
            <span>Residents Directory &amp; Privacy Shield</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Privacy-minimizing directory with coarse zoning, emergency break-glass, and signed floor transfers.
          </p>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search pseudonym or room..."
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 w-60 focus:outline-hidden"
          />
        </div>
      </div>

      {/* Floor Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit">
        <button
          onClick={() => setFloorTab('all')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            floorTab === 'all' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All Floors ({residents.length})
        </button>
        <button
          onClick={() => setFloorTab('1')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            floorTab === '1' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Floor 1 (Memory Care)
        </button>
        <button
          onClick={() => setFloorTab('2')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            floorTab === '2' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Floor 2 (Assisted Living)
        </button>
        <button
          onClick={() => setFloorTab('3')}
          className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
            floorTab === '3' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Floor 3 (Independent Living)
        </button>
      </div>

      {/* Residents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((r) => (
          <div
            key={r.id}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between overflow-hidden"
          >
            <div className="p-4 space-y-3">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{r.alias}</h3>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
                    <span>{r.id}</span>
                    <span>•</span>
                    <span>Age {r.ageRange}</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                  Floor {r.floor}
                </span>
              </div>

              {/* Location Badge (Coarse vs Unlocked High-Precision) */}
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <div className="flex items-center justify-between text-slate-500 text-[10px]">
                  <span className="flex items-center gap-1 font-semibold uppercase">
                    <MapPin className="w-3 h-3 text-teal-600" />
                    Indoor BLE Beacon Zone
                  </span>
                  <span>{r.emergencyUnlocked ? 'UNLOCKED' : 'COARSE MASKED'}</span>
                </div>
                <p className="font-medium text-slate-800 text-xs">{r.roomCoarse}</p>

                {r.emergencyUnlocked && (
                  <div className="mt-1 pt-1.5 border-t border-rose-200 text-rose-700 font-mono text-[10px]">
                    <strong>High Precision:</strong> {r.roomPrecise.roomNumber} ({r.roomPrecise.zone}) • {r.roomPrecise.coordinates}
                  </div>
                )}
              </div>

              {/* Vitals Summary */}
              <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block">Heart Rate</span>
                  <span className="font-bold font-mono text-slate-800 flex items-center justify-center gap-0.5">
                    <Heart className="w-2.5 h-2.5 text-rose-500 fill-rose-500" />
                    {r.heartRate} bpm
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block">Mobility</span>
                  <span className="font-bold font-mono text-teal-700">{r.mobilityScore}%</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block">Battery</span>
                  <span className="font-bold font-mono text-slate-800">{r.battery}%</span>
                </div>
              </div>

              {/* Emergency Contact & Gateway */}
              <div className="p-2.5 rounded-lg bg-slate-50 text-[11px] text-slate-600 space-y-0.5">
                <div className="text-slate-400 text-[10px] uppercase font-semibold">Emergency Contact Alias</div>
                <div className="font-medium text-slate-800">{r.emergencyContactAlias}</div>
              </div>
            </div>

            {/* Actions Grid */}
            <div className="p-3 bg-slate-50 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px]">
              <button
                onClick={() => onSelectResidentForAI(r)}
                className="py-1.5 px-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold border border-teal-200 flex items-center justify-center gap-1 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                <span>AI Summary</span>
              </button>

              <button
                onClick={() => onOpenFamilyShare(r)}
                className="py-1.5 px-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 font-medium border border-slate-200 flex items-center justify-center gap-1 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Family Share</span>
              </button>

              <button
                onClick={() => onOpenFloorTransfer(r)}
                className="py-1.5 px-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 font-medium border border-slate-200 flex items-center justify-center gap-1 transition-colors"
                title="Execute cryptographically signed floor transfer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-slate-500" />
                <span>Transfer Floor</span>
              </button>

              <button
                onClick={() => onOpenBreakGlass(r)}
                className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors ${
                  r.emergencyUnlocked
                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                    : 'bg-white hover:bg-rose-50 text-rose-700 border border-slate-200 hover:border-rose-300'
                }`}
                title="Break-glass authorized high-precision coordinates"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                <span>{r.emergencyUnlocked ? 'Unlocked' : 'Break-Glass'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
