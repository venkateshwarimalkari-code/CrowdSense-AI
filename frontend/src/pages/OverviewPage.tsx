import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Camera,
  MapPin,
  Shield,
  Users,
  Video,
} from 'lucide-react';
import type { NavSection, OverviewResponse, ZoneItem } from '../types';
import {
  MinimalAreaTrendChart,
  RiskDistributionChart,
  VenueSpatialMap,
  ZoneBarList,
} from '../components/Charts';
import { Card, RiskBadge, SectionHeader, SourceBadge, formatRelativeTime } from '../components/ui';

interface OverviewPageProps {
  overview: OverviewResponse | null;
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onAcknowledgeAlert: (id: number) => void;
}

export function OverviewPage({
  overview,
  loading,
  onNavigate,
  onAcknowledgeAlert,
}: OverviewPageProps) {
  const [selectedZone, setSelectedZone] = useState<ZoneItem | null>(null);

  if (loading && !overview) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-[#EFECE6]" />
        ))}
      </div>
    );
  }

  if (!overview || !overview.event) {
    return (
      <Card className="p-8 text-center">
        <p className="text-[14px] font-medium text-[#1F201D]">No event selected.</p>
        <p className="text-[12.5px] text-[#63625C] mt-1">
          Create or select an event in Event Management to start monitoring.
        </p>
      </Card>
    );
  }

  const { event, kpis, zones, density_trend, risk_distribution, recent_alerts } = overview;
  const activeZone = selectedZone
    ? zones.find((z) => z.id === selectedZone.id) || zones[0]
    : zones[0];

  const statCards = [
    {
      label: 'Total Active Cameras',
      value: `${kpis.total_active_cameras} / ${kpis.total_cameras}`,
      sub: 'All feeds operational',
      icon: Camera,
      tone: 'bg-[#ECF1F6] text-[#516D88]',
    },
    {
      label: 'Current Crowd Count',
      value: kpis.current_crowd_count.toLocaleString(),
      sub: `${kpis.ai_verified_zones} AI-verified zone(s)`,
      icon: Users,
      tone: 'bg-[#EBF1ED] text-[#4C6756]',
    },
    {
      label: 'Average Crowd Density',
      value: `${kpis.average_crowd_density}%`,
      sub: 'Mean zone capacity load',
      icon: Shield,
      tone: 'bg-[#E8F1F0] text-[#3F6B69]',
    },
    {
      label: 'Active Safety Alerts',
      value: String(kpis.active_safety_alerts),
      sub: kpis.active_safety_alerts > 0 ? 'Requires operator attention' : 'All clear',
      icon: AlertCircle,
      tone:
        kpis.active_safety_alerts > 0
          ? 'bg-[#FCF0EA] text-[#A84D20]'
          : 'bg-[#EBF1ED] text-[#4C6756]',
    },
    {
      label: 'Overall Safety Status',
      value: kpis.overall_safety_status,
      sub: 'Composite risk index',
      icon: Shield,
      tone:
        kpis.overall_safety_status === 'Critical'
          ? 'bg-[#FBECEC] text-[#9E3535]'
          : kpis.overall_safety_status === 'Elevated'
          ? 'bg-[#FCF0EA] text-[#A84D20]'
          : kpis.overall_safety_status === 'Guarded'
          ? 'bg-[#FBF5E8] text-[#9A651C]'
          : 'bg-[#EBF1ED] text-[#4C6756]',
    },
    {
      label: 'Total Monitored Zones',
      value: String(kpis.total_monitored_zones),
      sub: event.venue_type,
      icon: MapPin,
      tone: 'bg-[#F2F0EB] text-[#63625C]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Subtle Context & Data Transparency Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FFFFFC] border border-[#E6E3DC]">
        <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
          <span className="font-semibold text-[#1F201D]">{event.name}</span>
          <span className="text-[#D4D0C7]">·</span>
          <span className="inline-flex items-center gap-1 text-[#63625C]">
            <MapPin className="w-3.5 h-3.5" /> {event.location}
          </span>
          <span className="text-[#D4D0C7]">·</span>
          <span className="inline-flex items-center gap-1 text-[#63625C]">
            <Calendar className="w-3.5 h-3.5" /> {event.start_date}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <SourceBadge source={kpis.ai_verified_zones > 0 ? 'ai_cv' : 'simulated'} />
          <button
            onClick={() => onNavigate('monitoring')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5A7665] text-white text-[12px] font-medium hover:bg-[#4B6556] transition-colors"
          >
            <Video className="w-3.5 h-3.5" /> Analyze Video
          </button>
        </div>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="p-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-[12px] font-medium text-[#63625C]">{s.label}</p>
                <p className="text-[24px] font-semibold text-[#1F201D] mt-1.5 tracking-tight font-mono-num">
                  {s.value}
                </p>
                <p className="text-[11.5px] text-[#918F87] mt-1">{s.sub}</p>
              </div>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${s.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Row 2: Density Trend Chart + Venue Spatial Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-5">
          <SectionHeader
            title="Crowd Density Trend"
            subtitle="Average capacity utilization across monitored zones over time (dashed line marks 80% high threshold)"
          />
          <MinimalAreaTrendChart data={density_trend} valueKey="avg_density_pct" unit="%" />
        </Card>

        <Card className="lg:col-span-5 p-5 flex flex-col justify-between">
          <div>
            <SectionHeader
              title="Monitored Venue Map"
              subtitle="Click any zone tile to inspect live occupancy and source"
            />
            <VenueSpatialMap
              zones={zones}
              selectedZoneId={activeZone?.id}
              onSelectZone={(z) => setSelectedZone(z)}
            />
          </div>

          {activeZone && (
            <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE7E0] flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-semibold text-[#1F201D]">
                  {activeZone.code} · {activeZone.name}
                </p>
                <p className="text-[11px] text-[#63625C] font-mono-num">
                  {activeZone.current_count.toLocaleString()} / {activeZone.max_capacity.toLocaleString()} pax ({activeZone.area_sqm} m²)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <SourceBadge source={activeZone.data_source} />
                <RiskBadge level={activeZone.risk_level} />
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Row 3: Zone Distribution + Risk Distribution + Event Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 p-5">
          <SectionHeader
            title="Crowd Distribution by Zone"
            subtitle="Live occupancy relative to each zone's configured maximum capacity"
            action={
              <button
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5A7665] hover:underline"
              >
                Full analytics <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />
          <ZoneBarList zones={zones} />
        </Card>

        <div className="lg:col-span-6 space-y-5">
          <Card className="p-5">
            <SectionHeader
              title="Risk Level Distribution"
              subtitle="Current zone count across safety risk classifications"
            />
            <RiskDistributionChart distribution={risk_distribution} />
          </Card>

          <Card className="p-5">
            <SectionHeader
              title="Event Activity Summary"
              subtitle="Operational overview for the selected gathering"
              action={
                <button
                  onClick={() => onNavigate('events')}
                  className="text-[12px] font-medium text-[#5A7665] hover:underline"
                >
                  Manage events
                </button>
              }
            />
            <p className="text-[12.5px] text-[#63625C] leading-relaxed">{event.description}</p>
            <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-[#EFECE6]">
              <div>
                <p className="text-[11px] text-[#918F87]">Expected Peak</p>
                <p className="text-[14px] font-semibold font-mono-num text-[#1F201D]">
                  {event.expected_attendance.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#918F87]">Status</p>
                <p className="text-[14px] font-semibold capitalize text-[#4C6756]">{event.status}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#918F87]">AI Verified Zones</p>
                <p className="text-[14px] font-semibold font-mono-num text-[#1F201D]">
                  {kpis.ai_verified_zones} / {kpis.total_monitored_zones}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Row 4: Recent Safety Alerts */}
      <Card className="p-5">
        <SectionHeader
          title="Recent Safety Alerts"
          subtitle="Automated warnings generated from threshold monitoring and AI video analysis"
          action={
            <button
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5A7665] hover:underline"
            >
              Manage all alerts <ArrowRight className="w-3.5 h-3.5" />
            </button>
          }
        />
        {recent_alerts.length === 0 ? (
          <p className="text-[12.5px] text-[#63625C] py-4">No recent alerts for this event.</p>
        ) : (
          <div className="divide-y divide-[#EFECE6]">
            {recent_alerts.map((a) => (
              <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono-num text-[11px] text-[#918F87]">{a.alert_code}</span>
                    <RiskBadge level={a.risk_level} />
                    <SourceBadge source={a.source_type} />
                    <span className="text-[11px] text-[#918F87]">{formatRelativeTime(a.created_at)}</span>
                  </div>
                  <p className="text-[13px] font-medium text-[#1F201D]">{a.title}</p>
                  <p className="text-[12px] text-[#63625C] mt-0.5">{a.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px] px-2.5 py-1 rounded-lg bg-[#F2F0EB] text-[#63625C] capitalize">
                    {a.status}
                  </span>
                  {a.status === 'active' && (
                    <button
                      onClick={() => onAcknowledgeAlert(a.id)}
                      className="px-3 py-1 rounded-lg border border-[#D4E2D9] bg-[#EBF1ED] text-[#4C6756] text-[12px] font-medium hover:bg-[#DCE8E0] transition-colors"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
