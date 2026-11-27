import React, { useMemo, useState } from 'react';
import { Bell, Check, CheckCircle2, ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import type { AlertItem } from '../types';
import { Card, EmptyState, RiskBadge, SectionHeader, SourceBadge } from '../components/ui';

interface AlertsPageProps {
  alerts: AlertItem[];
  onRefresh: () => Promise<void>;
}

export function AlertsPage({ alerts, onRefresh }: AlertsPageProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | 'active' | 'acknowledged' | 'resolved'>('All');
  const [severityFilter, setSeverityFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const counts = useMemo(() => {
    return {
      active: alerts.filter((a) => a.status === 'active').length,
      acknowledged: alerts.filter((a) => a.status === 'acknowledged').length,
      resolved: alerts.filter((a) => a.status === 'resolved').length,
    };
  }, [alerts]);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (severityFilter !== 'All' && a.risk_level !== severityFilter) return false;
      if (dateFilter && a.created_at.slice(0, 10) < dateFilter) return false;
      return true;
    });
  }, [alerts, statusFilter, severityFilter, dateFilter]);

  const handleAcknowledge = async (id: number) => {
    setBusyId(id);
    try {
      await api.acknowledgeAlert(id);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleResolve = async (id: number) => {
    setBusyId(id);
    try {
      await api.resolveAlert(id);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[12px] text-[#63625C]">Active Alerts</p>
            <p className="text-[24px] font-semibold font-mono-num text-[#BE5D2C] mt-1">{counts.active}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FCF0EA] text-[#BE5D2C] flex items-center justify-center">
            <ShieldAlert className="w-4 h-4" />
          </div>
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[12px] text-[#63625C]">Acknowledged</p>
            <p className="text-[24px] font-semibold font-mono-num text-[#B57A28] mt-1">
              {counts.acknowledged}
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FBF5E8] text-[#B57A28] flex items-center justify-center">
            <Check className="w-4 h-4" />
          </div>
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[12px] text-[#63625C]">Resolved History</p>
            <p className="text-[24px] font-semibold font-mono-num text-[#5A7665] mt-1">{counts.resolved}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#EBF1ED] text-[#5A7665] flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </Card>
      </div>

      {/* Filters & Alert List */}
      <Card className="p-5">
        <SectionHeader
          title="Safety Alerts & Notifications"
          subtitle="Automated notifications triggered when zone density thresholds or AI motion patterns cross configured limits"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-[#F2F0EB] p-0.5 border border-[#E6E3DC]">
                {(['All', 'active', 'acknowledged', 'resolved'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1 rounded-lg text-[11.5px] font-medium capitalize transition-colors ${
                      statusFilter === tab
                        ? 'bg-[#FFFFFC] text-[#1F201D] shadow-xs'
                        : 'text-[#63625C] hover:text-[#1F201D]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="h-8 px-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12px]"
              >
                <option value="All">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Moderate">Moderate</option>
              </select>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter alerts from date"
                className="h-8 px-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12px] text-[#63625C]"
              />
            </div>
          }
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-5 h-5" />}
            title="No alerts match the current filters"
            description="Try clearing the severity or date filter to review full alert history."
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((a) => (
              <div
                key={a.id}
                className={`p-4 rounded-2xl border transition-colors ${
                  a.status === 'active'
                    ? 'bg-[#FFFFFC] border-[#E6DDD4]'
                    : 'bg-[#FAF9F6] border-[#EAE7E0]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-[240px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-[11.5px] font-semibold text-[#1F201D] px-2 py-0.5 rounded-md bg-[#F2F0EB]">
                        {a.alert_code}
                      </span>
                      <RiskBadge level={a.risk_level} />
                      <SourceBadge source={a.source_type} />
                      <span className="text-[11.5px] text-[#63625C]">
                        {a.category} · {a.zone_name}
                      </span>
                      <span className="text-[11px] text-[#918F87]">
                        {new Date(a.created_at).toLocaleString()}
                      </span>
                    </div>

                    <h4 className="text-[14px] font-semibold text-[#1F201D]">{a.title}</h4>
                    <p className="text-[12.5px] text-[#63625C]">{a.description}</p>
                    <p className="text-[12px] text-[#4C6756] bg-[#EBF1ED]/70 border border-[#D4E2D9] rounded-xl px-3 py-1.5 mt-2">
                      <span className="font-semibold">Recommended Action: </span>
                      {a.recommended_action}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full capitalize border ${
                        a.status === 'active'
                          ? 'bg-[#FCF0EA] text-[#A84D20] border-[#F0CEBE]'
                          : a.status === 'acknowledged'
                          ? 'bg-[#FBF5E8] text-[#9A651C] border-[#EDDDBB]'
                          : 'bg-[#EBF1ED] text-[#4C6756] border-[#D4E2D9]'
                      }`}
                    >
                      {a.status}
                    </span>

                    <div className="flex items-center gap-2 mt-1">
                      {a.status === 'active' && (
                        <button
                          disabled={busyId === a.id}
                          onClick={() => handleAcknowledge(a.id)}
                          className="px-3 py-1.5 rounded-xl border border-[#E6E3DC] bg-[#FFFFFC] hover:bg-[#F2F0EB] text-[12px] font-medium text-[#1F201D] disabled:opacity-50"
                        >
                          Acknowledge
                        </button>
                      )}
                      {a.status !== 'resolved' && (
                        <button
                          disabled={busyId === a.id}
                          onClick={() => handleResolve(a.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#5A7665] hover:bg-[#4B6556] text-[12px] font-medium text-white disabled:opacity-50"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                    {a.acknowledged_by && (
                      <span className="text-[10.5px] text-[#918F87]">
                        Handled by {a.acknowledged_by}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
