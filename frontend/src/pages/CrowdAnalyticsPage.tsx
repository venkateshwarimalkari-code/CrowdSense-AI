import React, { useState } from 'react';
import { Check, Edit3, Gauge, Layers, Users } from 'lucide-react';
import { api } from '../api/client';
import type { ZoneItem } from '../types';
import { MinimalAreaTrendChart } from '../components/Charts';
import { Card, RiskBadge, SectionHeader, SourceBadge } from '../components/ui';

interface CrowdAnalyticsPageProps {
  analytics: any;
  zones: ZoneItem[];
  onRefresh: () => Promise<void>;
}

export function CrowdAnalyticsPage({ analytics, zones, onRefresh }: CrowdAnalyticsPageProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<number>(zones[0]?.id ?? 0);
  const [editingZoneId, setEditingZoneId] = useState<number | null>(null);
  const [editCapacity, setEditCapacity] = useState<string>('');
  const [editArea, setEditArea] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const analyticsZones: any[] = analytics?.zones || zones;
  const activeZone =
    analyticsZones.find((z) => z.id === selectedZoneId) || analyticsZones[0] || null;
  const summary = analytics?.summary || {
    total_people: 0,
    total_capacity: 0,
    utilization_pct: 0,
    zones_near_limit: 0,
  };

  const startEdit = (z: any) => {
    setEditingZoneId(z.id);
    setEditCapacity(String(z.max_capacity));
    setEditArea(String(z.area_sqm));
  };

  const saveEdit = async (zoneId: number) => {
    setSaving(true);
    try {
      await api.updateZone(zoneId, {
        max_capacity: Math.max(5, Number(editCapacity) || 100),
        area_sqm: Math.max(10, Number(editArea) || 100),
      });
      setEditingZoneId(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Utilization Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-[11.5px] text-[#63625C]">Estimated Venue Crowd</p>
          <p className="text-[22px] font-semibold font-mono-num text-[#1F201D] mt-1">
            {summary.total_people.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#918F87] mt-0.5">Across all monitored zones</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11.5px] text-[#63625C]">Configured Total Capacity</p>
          <p className="text-[22px] font-semibold font-mono-num text-[#1F201D] mt-1">
            {summary.total_capacity.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#918F87] mt-0.5">Editable per zone below</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11.5px] text-[#63625C]">Overall Capacity Utilization</p>
          <p className="text-[22px] font-semibold font-mono-num text-[#1F201D] mt-1">
            {summary.utilization_pct}%
          </p>
          <p className="text-[11px] text-[#918F87] mt-0.5">Weighted occupancy index</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11.5px] text-[#63625C]">Zones Approaching Limit (≥65%)</p>
          <p className="text-[22px] font-semibold font-mono-num text-[#BE5D2C] mt-1">
            {summary.zones_near_limit}
          </p>
          <p className="text-[11px] text-[#918F87] mt-0.5">Prioritize proactive dispersal</p>
        </Card>
      </div>

      {/* Zone Heat Matrix + Historical Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 p-5">
          <SectionHeader
            title="Live Crowd Density Matrix"
            subtitle="Spatial intensity across zones; select any cell to inspect historical trajectory"
          />
          <div className="grid grid-cols-2 gap-3">
            {analyticsZones.map((z) => {
              const isSelected = activeZone?.id === z.id;
              const tileBg =
                z.density_level === 'Critical'
                  ? 'bg-[#FBECEC] border-[#ECC8C8]'
                  : z.density_level === 'High'
                  ? 'bg-[#FCF0EA] border-[#F0CEBE]'
                  : z.density_level === 'Moderate'
                  ? 'bg-[#FBF5E8] border-[#EDDDBB]'
                  : 'bg-[#EBF1ED] border-[#D4E2D9]';

              return (
                <button
                  key={z.id}
                  onClick={() => setSelectedZoneId(z.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all ${tileBg} ${
                    isSelected ? 'ring-2 ring-[#1F201D]/25' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[11px] font-semibold text-[#1F201D]">
                      {z.code}
                    </span>
                    <span className="font-mono-num text-[13px] font-semibold text-[#1F201D]">
                      {z.density_pct}%
                    </span>
                  </div>
                  <p className="text-[12.5px] font-medium text-[#1F201D] truncate mt-1">{z.name}</p>
                  <p className="text-[11px] text-[#63625C] font-mono-num mt-0.5">
                    {z.current_count} pax · {(z.density_per_sqm ?? z.current_count / z.area_sqm).toFixed(2)}/m²
                  </p>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-7 p-5">
          <SectionHeader
            title={activeZone ? `Historical Density Trend — ${activeZone.code} (${activeZone.name})` : 'Zone Trend'}
            subtitle="Capacity utilization % tracked over recent monitoring intervals"
            action={activeZone ? <RiskBadge level={activeZone.density_level} /> : undefined}
          />
          {activeZone && (
            <>
              <MinimalAreaTrendChart
                data={(activeZone.history || []).map((h: any) => ({
                  time: h.time,
                  density_pct: h.density_pct,
                  crowd_count: h.count,
                }))}
                valueKey="density_pct"
                unit="%"
                accentColor="#4A7876"
              />
              <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-[#EFECE6]">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#63625C]" />
                  <div>
                    <p className="text-[10.5px] text-[#918F87]">Occupants</p>
                    <p className="text-[13px] font-semibold font-mono-num">{activeZone.current_count}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#63625C]" />
                  <div>
                    <p className="text-[10.5px] text-[#918F87]">Persons / m²</p>
                    <p className="text-[13px] font-semibold font-mono-num">
                      {(activeZone.density_per_sqm ?? activeZone.current_count / activeZone.area_sqm).toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-[#63625C]" />
                  <div>
                    <p className="text-[10.5px] text-[#918F87]">Max Capacity</p>
                    <p className="text-[13px] font-semibold font-mono-num">{activeZone.max_capacity}</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Configurable Zone Capacity Table */}
      <Card className="p-5 overflow-hidden">
        <SectionHeader
          title="Zone Density & Capacity Configuration"
          subtitle="Adjust zone floor area (m²) and maximum safe capacity thresholds in real time"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E3DC] text-[11.5px] font-medium text-[#63625C]">
                <th className="py-2.5 pr-4">Zone</th>
                <th className="py-2.5 px-3">Current Count</th>
                <th className="py-2.5 px-3">Area (m²)</th>
                <th className="py-2.5 px-3">Max Capacity</th>
                <th className="py-2.5 px-3">Density / m²</th>
                <th className="py-2.5 px-3">Utilization</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Source</th>
                <th className="py-2.5 pl-3 text-right">Configure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] text-[12.5px]">
              {analyticsZones.map((z) => {
                const isEditing = editingZoneId === z.id;
                return (
                  <tr key={z.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 pr-4">
                      <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-[#F2F0EB] text-[#63625C] mr-2">
                        {z.code}
                      </span>
                      <span className="font-medium text-[#1F201D]">{z.name}</span>
                    </td>
                    <td className="py-3 px-3 font-mono-num">{z.current_count.toLocaleString()}</td>
                    <td className="py-3 px-3 font-mono-num">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editArea}
                          onChange={(e) => setEditArea(e.target.value)}
                          className="w-20 h-7 px-2 rounded-lg border border-[#5A7665] bg-white text-[12px]"
                        />
                      ) : (
                        z.area_sqm
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-num">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editCapacity}
                          onChange={(e) => setEditCapacity(e.target.value)}
                          className="w-24 h-7 px-2 rounded-lg border border-[#5A7665] bg-white text-[12px]"
                        />
                      ) : (
                        z.max_capacity.toLocaleString()
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-num">
                      {(z.density_per_sqm ?? z.current_count / z.area_sqm).toFixed(2)}
                    </td>
                    <td className="py-3 px-3 font-mono-num font-semibold">{z.density_pct}%</td>
                    <td className="py-3 px-3">
                      <RiskBadge level={z.density_level} />
                    </td>
                    <td className="py-3 px-3">
                      <SourceBadge source={z.data_source} />
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {isEditing ? (
                        <button
                          disabled={saving}
                          onClick={() => saveEdit(z.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#5A7665] text-white text-[11.5px] font-medium"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                      ) : (
                        <button
                          onClick={() => startEdit(z)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6E3DC] bg-[#FFFFFC] text-[#63625C] hover:text-[#1F201D] text-[11.5px]"
                        >
                          <Edit3 className="w-3 h-3" /> Edit Limits
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
