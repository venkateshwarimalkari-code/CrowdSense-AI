import React, { useMemo, useState } from 'react';
import { Bell, Check, Menu, Radio, Search, X } from 'lucide-react';
import type { AlertItem, CameraItem, EventItem, NavSection, ZoneItem } from '../types';
import { RiskBadge, formatRelativeTime } from './ui';

interface TopBarProps {
  title: string;
  subtitle: string;
  events: EventItem[];
  selectedEventId: number | undefined;
  onSelectEvent: (id: number) => void;
  wsConnected: boolean;
  alerts: AlertItem[];
  zones: ZoneItem[];
  cameras: CameraItem[];
  onNavigate: (section: NavSection) => void;
  onAcknowledgeAlert: (id: number) => void;
  onOpenMobileMenu: () => void;
}

export function TopBar({
  title,
  subtitle,
  events,
  selectedEventId,
  onSelectEvent,
  wsConnected,
  alerts,
  zones,
  cameras,
  onNavigate,
  onAcknowledgeAlert,
  onOpenMobileMenu,
}: TopBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const activeAlerts = useMemo(() => alerts.filter((a) => a.status === 'active'), [alerts]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { type: string; label: string; meta: string; target: NavSection }[] = [];
    zones.forEach((z) => {
      if (z.name.toLowerCase().includes(q) || z.code.toLowerCase().includes(q)) {
        results.push({
          type: 'Zone',
          label: `${z.code} · ${z.name}`,
          meta: `${z.density_pct}% (${z.risk_level})`,
          target: 'analytics',
        });
      }
    });
    cameras.forEach((c) => {
      if (c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) {
        results.push({
          type: 'Camera',
          label: `${c.code} · ${c.name}`,
          meta: c.zone_name,
          target: 'monitoring',
        });
      }
    });
    alerts.forEach((a) => {
      if (a.title.toLowerCase().includes(q) || a.alert_code.toLowerCase().includes(q)) {
        results.push({
          type: 'Alert',
          label: `${a.alert_code} · ${a.title}`,
          meta: a.risk_level,
          target: 'alerts',
        });
      }
    });
    events.forEach((e) => {
      if (e.name.toLowerCase().includes(q) || e.location.toLowerCase().includes(q)) {
        results.push({
          type: 'Event',
          label: e.name,
          meta: e.location,
          target: 'events',
        });
      }
    });
    return results.slice(0, 7);
  }, [searchQuery, zones, cameras, alerts, events]);

  return (
    <header className="sticky top-0 z-20 h-[60px] bg-[#F8F7F4]/90 backdrop-blur-md border-b border-[#E6E3DC] px-4 lg:px-7 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-1.5 rounded-lg text-[#63625C] hover:bg-[#EAE7E0]"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-[16px] font-semibold text-[#1F201D] leading-tight truncate">{title}</h1>
          <p className="text-[11.5px] text-[#63625C] truncate hidden sm:block">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Global search */}
        <div className="relative hidden md:block w-56 lg:w-64">
          <Search className="w-3.5 h-3.5 text-[#918F87] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search zones, cameras, alerts..."
            className="w-full h-8 pl-8 pr-7 rounded-xl bg-[#FFFFFC] border border-[#E6E3DC] text-[12px] text-[#1F201D] placeholder:text-[#918F87] focus:outline-none focus:border-[#5A7665] transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#918F87] hover:text-[#1F201D]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-[#FFFFFC] border border-[#E6E3DC] rounded-xl shadow-lg py-1.5 z-50">
              {searchResults.map((res, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    onNavigate(res.target);
                    setSearchQuery('');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#F4F2ED] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase tracking-wider text-[#918F87] mr-1.5">
                      {res.type}
                    </span>
                    <span className="text-[12px] font-medium text-[#1F201D] truncate">{res.label}</span>
                  </div>
                  <span className="text-[11px] text-[#63625C] shrink-0">{res.meta}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Active event switcher */}
        <select
          value={selectedEventId ?? ''}
          onChange={(e) => onSelectEvent(Number(e.target.value))}
          aria-label="Select monitored event"
          className="h-8 max-w-[180px] sm:max-w-[220px] px-2.5 rounded-xl bg-[#FFFFFC] border border-[#E6E3DC] text-[12px] font-medium text-[#1F201D] focus:outline-none focus:border-[#5A7665]"
        >
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
            </option>
          ))}
        </select>

        {/* Live WebSocket status pill */}
        <div
          className={`hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-xl border text-[11.5px] font-medium ${
            wsConnected
              ? 'bg-[#EBF1ED] border-[#D4E2D9] text-[#4C6756]'
              : 'bg-[#F2F0EB] border-[#E6E3DC] text-[#63625C]'
          }`}
          title="Real-time telemetry connection"
        >
          <Radio className="w-3.5 h-3.5" />
          <span>{wsConnected ? 'Live Stream' : 'Synced'}</span>
        </div>

        {/* Notifications bell */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative w-8 h-8 rounded-xl bg-[#FFFFFC] border border-[#E6E3DC] flex items-center justify-center text-[#63625C] hover:text-[#1F201D] hover:bg-[#F4F2ED] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {activeAlerts.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#BE5D2C] text-white text-[10px] font-mono-num font-semibold flex items-center justify-center">
                {activeAlerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#FFFFFC] border border-[#E6E3DC] rounded-2xl shadow-lg p-3 z-50">
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-[#EFECE6]">
                <span className="text-[13px] font-semibold text-[#1F201D]">
                  Active Safety Alerts ({activeAlerts.length})
                </span>
                <button
                  onClick={() => {
                    onNavigate('alerts');
                    setNotifOpen(false);
                  }}
                  className="text-[11.5px] font-medium text-[#5A7665] hover:underline"
                >
                  View all
                </button>
              </div>
              {activeAlerts.length === 0 ? (
                <p className="text-[12px] text-[#63625C] py-6 text-center">
                  No active safety warnings at this moment.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {activeAlerts.slice(0, 5).map((a) => (
                    <div
                      key={a.id}
                      className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE7E0] flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <RiskBadge level={a.risk_level} />
                        <span className="text-[10.5px] text-[#918F87]">
                          {formatRelativeTime(a.created_at)}
                        </span>
                      </div>
                      <p className="text-[12.5px] font-medium text-[#1F201D] leading-snug">{a.title}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[#63625C]">{a.zone_name}</span>
                        <button
                          onClick={() => onAcknowledgeAlert(a.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4C6756] hover:underline"
                        >
                          <Check className="w-3 h-3" /> Acknowledge
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
