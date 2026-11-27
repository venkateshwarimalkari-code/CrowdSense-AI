import React, { useState } from 'react';
import type { ZoneItem } from '../types';

export function MinimalAreaTrendChart({
  data,
  height = 210,
  valueKey = 'avg_density_pct',
  unit = '%',
  accentColor = '#5A7665',
}: {
  data: { time: string; [key: string]: any }[];
  height?: number;
  valueKey?: string;
  unit?: string;
  accentColor?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-[180px] flex items-center justify-center text-[12px] text-[#918F87]">
        No trend readings recorded yet.
      </div>
    );
  }

  const width = 560;
  const padL = 38;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const values = data.map((d) => Number(d[valueKey] ?? 0));
  const rawMax = Math.max(...values, unit === '%' ? 100 : 10);
  const maxVal = unit === '%' ? Math.max(100, Math.ceil(rawMax / 20) * 20) : Math.ceil(rawMax * 1.15);

  const pts = data.map((d, i) => {
    const x = padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const y = padT + innerH - (Number(d[valueKey] ?? 0) / maxVal) * innerH;
    return { x, y, item: d, val: Number(d[valueKey] ?? 0) };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const hovered = hoverIdx !== null ? pts[hoverIdx] : null;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id={`areaGrad-${valueKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.16" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridTicks.map((t) => {
          const gy = padT + innerH - t * innerH;
          const label = Math.round(maxVal * t);
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={gy}
                x2={width - padR}
                y2={gy}
                stroke="#EAE7E0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={gy + 3.5}
                textAnchor="end"
                className="fill-[#918F87] text-[10px] font-mono-num"
              >
                {label}
                {unit}
              </text>
            </g>
          );
        })}

        {/* Threshold guide at 80% when viewing percentage */}
        {unit === '%' && (
          <line
            x1={padL}
            y1={padT + innerH - (80 / maxVal) * innerH}
            x2={width - padR}
            y2={padT + innerH - (80 / maxVal) * innerH}
            stroke="#D69E5C"
            strokeDasharray="4 4"
            strokeWidth="1"
            opacity="0.7"
          />
        )}

        <path d={areaPath} fill={`url(#areaGrad-${valueKey})`} />
        <path d={linePath} fill="none" stroke={accentColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

        {pts.map((p, i) => (
          <g key={i}>
            {(i % Math.max(1, Math.floor(pts.length / 6)) === 0 || i === pts.length - 1) && (
              <text
                x={p.x}
                y={height - 6}
                textAnchor="middle"
                className="fill-[#918F87] text-[10px] font-mono-num"
              >
                {p.item.time}
              </text>
            )}
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === i ? 4.5 : 2.5}
              fill={hoverIdx === i ? '#FFFFFC' : accentColor}
              stroke={accentColor}
              strokeWidth={hoverIdx === i ? 2 : 0}
              className="transition-all duration-150"
            />
            <rect
              x={p.x - innerW / Math.max(1, pts.length * 2)}
              y={padT}
              width={innerW / Math.max(1, pts.length)}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            />
          </g>
        ))}

        {hovered && (
          <g transform={`translate(${Math.min(width - 135, Math.max(padL, hovered.x - 55))}, ${Math.max(4, hovered.y - 44)})`}>
            <rect width="118" height="34" rx="8" fill="#1F201D" opacity="0.92" />
            <text x="10" y="14" className="fill-[#D6D3CB] text-[9.5px] font-mono-num">
              {hovered.item.time}
            </text>
            <text x="10" y="27" className="fill-[#FFFFFC] text-[11px] font-medium font-mono-num">
              {hovered.val}
              {unit} · {hovered.item.crowd_count?.toLocaleString?.() ?? hovered.item.people_count ?? ''}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function ZoneBarList({ zones }: { zones: ZoneItem[] }) {
  const barColor = (level: string) => {
    if (level === 'Critical') return 'bg-[#B34242]';
    if (level === 'High') return 'bg-[#BE5D2C]';
    if (level === 'Moderate') return 'bg-[#B57A28]';
    return 'bg-[#5A7665]';
  };

  return (
    <div className="space-y-3.5">
      {zones.map((z) => (
        <div key={z.id} className="group">
          <div className="flex items-center justify-between text-[12.5px] mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-[#F2F0EB] text-[#63625C]">
                {z.code}
              </span>
              <span className="font-medium text-[#1F201D] truncate">{z.name}</span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 font-mono-num text-[12px]">
              <span className="text-[#63625C]">
                {z.current_count.toLocaleString()}/{z.max_capacity.toLocaleString()}
              </span>
              <span className="font-medium text-[#1F201D] w-12 text-right">{z.density_pct}%</span>
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-[#F1EFEA] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor(z.density_level)}`}
              style={{ width: `${Math.min(100, z.density_pct)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RiskDistributionChart({ distribution }: { distribution: Record<string, number> }) {
  const items = [
    { key: 'Low', label: 'Low Risk', color: '#5A7665', bg: '#EBF1ED' },
    { key: 'Moderate', label: 'Moderate', color: '#B57A28', bg: '#FBF5E8' },
    { key: 'High', label: 'High Risk', color: '#BE5D2C', bg: '#FCF0EA' },
    { key: 'Critical', label: 'Critical', color: '#B34242', bg: '#FBECEC' },
  ];
  const total = Math.max(
    1,
    items.reduce((acc, it) => acc + (distribution[it.key] || 0), 0)
  );

  return (
    <div className="space-y-4">
      <div className="flex h-3 w-full rounded-full overflow-hidden bg-[#F1EFEA]">
        {items.map((it) => {
          const val = distribution[it.key] || 0;
          if (!val) return null;
          return (
            <div
              key={it.key}
              style={{ width: `${(val / total) * 100}%`, backgroundColor: it.color }}
              className="transition-all duration-500 border-r border-[#FFFFFC] last:border-r-0"
              title={`${it.label}: ${val} zone(s)`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {items.map((it) => {
          const count = distribution[it.key] || 0;
          return (
            <div
              key={it.key}
              className="flex items-center justify-between px-3 py-2 rounded-xl border border-[#EAE7E0] bg-[#FAF9F6]"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: it.color }} />
                <span className="text-[12px] text-[#63625C]">{it.label}</span>
              </div>
              <span className="font-mono-num text-[13px] font-semibold text-[#1F201D]">{count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function VenueSpatialMap({
  zones,
  selectedZoneId,
  onSelectZone,
}: {
  zones: ZoneItem[];
  selectedZoneId?: number | null;
  onSelectZone?: (zone: ZoneItem) => void;
}) {
  const fillForLevel = (level: string) => {
    if (level === 'Critical') return { fill: '#FBECEC', stroke: '#C96A6A', text: '#8C2D2D' };
    if (level === 'High') return { fill: '#FCF0EA', stroke: '#CE7A4F', text: '#8F3F19' };
    if (level === 'Moderate') return { fill: '#FBF5E8', stroke: '#CCA05B', text: '#875714' };
    return { fill: '#EBF1ED', stroke: '#87A593', text: '#3F5949' };
  };

  return (
    <div className="w-full rounded-xl border border-[#EAE7E0] bg-[#FAF9F6] p-3">
      <svg viewBox="0 0 100 98" className="w-full h-[220px]">
        {/* Architectural venue perimeter */}
        <rect
          x="3"
          y="3"
          width="94"
          height="92"
          rx="4"
          fill="#FFFFFC"
          stroke="#E0DDD5"
          strokeWidth="0.6"
          strokeDasharray="1.5 1.5"
        />
        <text x="50" y="93.5" textAnchor="middle" className="fill-[#918F87] text-[3px] tracking-wider uppercase">
          Monitored Venue Floorplan
        </text>

        {zones.map((z) => {
          const palette = fillForLevel(z.risk_level);
          const isSelected = selectedZoneId === z.id;
          return (
            <g
              key={z.id}
              onClick={() => onSelectZone?.(z)}
              className="cursor-pointer transition-opacity hover:opacity-90"
            >
              <rect
                x={z.map_x}
                y={z.map_y}
                width={z.map_w}
                height={z.map_h}
                rx="2.2"
                fill={palette.fill}
                stroke={isSelected ? '#1F201D' : palette.stroke}
                strokeWidth={isSelected ? '1.1' : '0.6'}
              />
              <text
                x={z.map_x + 2.2}
                y={z.map_y + 5.2}
                className="text-[3.4px] font-semibold"
                fill={palette.text}
              >
                {z.code}
              </text>
              <text
                x={z.map_x + z.map_w - 2.2}
                y={z.map_y + 5.2}
                textAnchor="end"
                className="text-[3.2px] font-mono-num font-semibold"
                fill={palette.text}
              >
                {z.density_pct}%
              </text>
              <text
                x={z.map_x + z.map_w / 2}
                y={z.map_y + z.map_h / 2 + 1}
                textAnchor="middle"
                className="text-[3.1px] font-medium"
                fill="#2B2C28"
              >
                {z.name.length > 18 ? z.name.slice(0, 17) + '…' : z.name}
              </text>
              <text
                x={z.map_x + z.map_w / 2}
                y={z.map_y + z.map_h / 2 + 5.5}
                textAnchor="middle"
                className="text-[2.8px] font-mono-num"
                fill="#63625C"
              >
                {z.current_count.toLocaleString()} pax
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
