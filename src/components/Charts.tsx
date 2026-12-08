import React, { useState } from 'react';

/**
 * 24-Hour Mobility Trend Chart
 * Renders smooth SVG spline with hover coordinates and gradient fill.
 */
export const MobilityTrendChart: React.FC<{
  data?: number[];
  labels?: string[];
}> = ({
  data = [45, 42, 38, 35, 36, 40, 52, 68, 75, 82, 79, 84, 88, 86, 74, 80, 83, 78, 65, 58, 52, 48, 44, 42],
  labels = ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const width = 600;
  const height = 180;
  const paddingX = 30;
  const paddingY = 25;
  const chartWidth = width - paddingX * 2;
  const chartHeight = height - paddingY * 2;

  const maxVal = 100;
  const minVal = 0;

  const points = data.map((val, idx) => {
    const x = paddingX + (idx / (data.length - 1)) * chartWidth;
    const y = height - paddingY - ((val - minVal) / (maxVal - minVal)) * chartHeight;
    return { x, y, val, idx };
  });

  // Generate cubic Bezier path
  let pathD = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    pathD += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }

  const fillPathD = `${pathD} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;

  return (
    <div className="relative w-full overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
        <defs>
          <linearGradient id="mobilityGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal Guide Lines */}
        {[25, 50, 75, 100].map((level) => {
          const y = height - paddingY - (level / 100) * chartHeight;
          return (
            <g key={level}>
              <line
                x1={paddingX}
                y1={y}
                x2={width - paddingX}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text x={paddingX - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#94a3b8" fontFamily="monospace">
                {level}%
              </text>
            </g>
          );
        })}

        {/* Area Fill */}
        <path d={fillPathD} fill="url(#mobilityGrad)" />

        {/* Spline Stroke */}
        <path d={pathD} fill="none" stroke="#0d9488" strokeWidth="2.5" strokeLinecap="round" />

        {/* Data Interactive Points */}
        {points.map((p) => (
          <circle
            key={p.idx}
            cx={p.x}
            cy={p.y}
            r={hoverIndex === p.idx ? 5 : 3}
            fill={hoverIndex === p.idx ? '#0f766e' : '#14b8a6'}
            stroke="#ffffff"
            strokeWidth="2"
            className="cursor-pointer transition-all duration-150"
            onMouseEnter={() => setHoverIndex(p.idx)}
            onMouseLeave={() => setHoverIndex(null)}
          />
        ))}

        {/* X Axis Labels */}
        {labels.map((lbl, idx) => {
          const x = paddingX + (idx / (labels.length - 1)) * chartWidth;
          return (
            <text
              key={lbl}
              x={x}
              y={height - 6}
              textAnchor="middle"
              fontSize="9"
              fill="#64748b"
              fontFamily="monospace"
            >
              {lbl}
            </text>
          );
        })}
      </svg>

      {/* Tooltip Overlay */}
      {hoverIndex !== null && (
        <div
          className="absolute pointer-events-none bg-slate-900 text-white text-[11px] px-2.5 py-1 rounded shadow-md border border-slate-700 font-mono -translate-x-1/2 -translate-y-full"
          style={{
            left: `${(points[hoverIndex].x / width) * 100}%`,
            top: `${(points[hoverIndex].y / height) * 100}%`,
          }}
        >
          Mobility: {data[hoverIndex]}% (Hour {hoverIndex}:00)
        </div>
      )}
    </div>
  );
};

/**
 * Floor Activity Distribution Bar Chart
 */
export const FloorActivityBarChart: React.FC = () => {
  const floors = [
    { name: 'Floor 1 (Memory)', walking: 32, sitting: 48, resting: 20 },
    { name: 'Floor 2 (Assisted)', walking: 45, sitting: 35, resting: 20 },
    { name: 'Floor 3 (Indep)', walking: 62, sitting: 28, resting: 10 },
  ];

  return (
    <div className="space-y-3">
      {floors.map((f) => (
        <div key={f.name} className="text-xs">
          <div className="flex justify-between items-center mb-1 text-slate-700 font-medium">
            <span>{f.name}</span>
            <span className="text-slate-400 font-mono text-[11px]">
              {f.walking}% Walk • {f.sitting}% Sit • {f.resting}% Rest
            </span>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full flex overflow-hidden">
            <div
              className="bg-teal-500 h-full transition-all duration-500"
              style={{ width: `${f.walking}%` }}
              title={`Walking: ${f.walking}%`}
            />
            <div
              className="bg-sky-400 h-full transition-all duration-500"
              style={{ width: `${f.sitting}%` }}
              title={`Sitting: ${f.sitting}%`}
            />
            <div
              className="bg-slate-300 h-full transition-all duration-500"
              style={{ width: `${f.resting}%` }}
              title={`Resting: ${f.resting}%`}
            />
          </div>
        </div>
      ))}
      <div className="flex items-center justify-end gap-4 text-[11px] text-slate-500 pt-1">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-teal-500"></span> Walking
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-sky-400"></span> Sitting
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-300"></span> Resting
        </span>
      </div>
    </div>
  );
};

/**
 * Fall Impact Kinematics Chart
 * Shows acceleration spike -> impact transient -> immobility window
 */
export const HeartRateFallSpikeChart: React.FC<{ peakG?: number; immobilitySec?: number }> = ({
  peakG = 3.42,
  immobilitySec = 16,
}) => {
  const width = 500;
  const height = 140;

  // Synthesize kinematic wave: pre-fall walking -> rapid descent (free-fall ~0.2g) -> impact spike -> stillness
  const signalPoints = [
    { x: 10, y: 70 },
    { x: 30, y: 75 },
    { x: 50, y: 65 },
    { x: 70, y: 78 },
    { x: 90, y: 70 },
    { x: 110, y: 110 }, // free fall dip (low g)
    { x: 125, y: 115 },
    { x: 140, y: 15 }, // IMPACT SPIKE (high g)
    { x: 155, y: 40 }, // secondary bounce
    { x: 170, y: 92 },
    { x: 190, y: 90 }, // immobility flatline
    { x: 230, y: 90 },
    { x: 270, y: 91 },
    { x: 320, y: 90 },
    { x: 380, y: 90 },
    { x: 440, y: 90 },
    { x: 490, y: 90 },
  ];

  const pathStr = signalPoints.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`, '');

  return (
    <div className="w-full bg-slate-950 p-3 rounded-xl border border-slate-800 text-slate-200">
      <div className="flex justify-between items-center text-xs mb-2 text-slate-400">
        <span className="font-semibold text-rose-400 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
          IMU Tri-Axial Kinematic Waveform
        </span>
        <span className="font-mono text-[11px] text-slate-400">
          Peak Deceleration: <strong className="text-rose-300">{peakG}g</strong> | Stillness: <strong className="text-amber-300">{immobilitySec}s</strong>
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
        {/* Background Grid */}
        {[30, 60, 90, 120].map((y) => (
          <line key={y} x1="0" y1={y} x2={width} y2={y} stroke="#1e293b" strokeDasharray="2 2" strokeWidth="0.8" />
        ))}

        {/* Free-fall zone highlight */}
        <rect x="105" y="10" width="30" height="110" fill="#3b82f6" fillOpacity="0.1" />
        <text x="120" y="125" textAnchor="middle" fontSize="8" fill="#60a5fa" fontFamily="monospace">
          Descent
        </text>

        {/* Impact zone highlight */}
        <rect x="135" y="10" width="30" height="110" fill="#f43f5e" fillOpacity="0.18" />
        <text x="150" y="24" textAnchor="middle" fontSize="9" fill="#fda4af" fontWeight="bold" fontFamily="monospace">
          {peakG}g Impact
        </text>

        {/* Immobility zone highlight */}
        <rect x="180" y="10" width="310" height="110" fill="#f59e0b" fillOpacity="0.08" />
        <text x="330" y="125" textAnchor="middle" fontSize="9" fill="#fbbf24" fontFamily="monospace">
          Post-Fall Immobility ({immobilitySec}s Stillness Flatline)
        </text>

        {/* Signal Waveform Line */}
        <path d={pathStr} fill="none" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

        {/* Peak Dot */}
        <circle cx="140" cy="15" r="4.5" fill="#f43f5e" stroke="#ffffff" strokeWidth="2" />
      </svg>
    </div>
  );
};

/**
 * Donut Metric Ring
 */
export const DonutMetric: React.FC<{
  percent: number;
  label: string;
  sublabel: string;
  color?: string;
}> = ({ percent, label, sublabel, color = '#0d9488' }) => {
  const size = 90;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percent / 100) * circumference;

  return (
    <div className="flex items-center gap-3">
      <div className="relative w-[90px] h-[90px] shrink-0">
        <svg width={size} height={size} className="transform -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center font-bold text-sm text-slate-800 font-mono">
          {percent}%
        </div>
      </div>
      <div>
        <p className="text-xs font-bold text-slate-900">{label}</p>
        <p className="text-[11px] text-slate-500 mt-0.5">{sublabel}</p>
      </div>
    </div>
  );
};
