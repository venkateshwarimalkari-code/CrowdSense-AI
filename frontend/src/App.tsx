import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api } from './api/client';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { Card } from './components/ui';
import { AlertsPage } from './pages/AlertsPage';
import { CrowdAnalyticsPage } from './pages/CrowdAnalyticsPage';
import { EventsPage } from './pages/EventsPage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { OverviewPage } from './pages/OverviewPage';
import { ReportsPage } from './pages/ReportsPage';
import { RiskDetectionPage } from './pages/RiskDetectionPage';
import { SettingsPage } from './pages/SettingsPage';
import type {
  AlertItem,
  CameraItem,
  EventItem,
  NavSection,
  OverviewResponse,
  RiskDetectionItem,
  SettingsData,
  VideoJobItem,
  VideoSampleItem,
  ZoneItem,
} from './types';

const PAGE_META: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Real-time crowd intelligence, occupancy health, and active risk posture',
  },
  monitoring: {
    title: 'Live Monitoring',
    subtitle: 'Camera feeds, real OpenCV video analysis, density heatmaps, and demonstration telemetry',
  },
  analytics: {
    title: 'Crowd Analytics',
    subtitle: 'Zone density calculations, capacity utilization, and threshold configuration',
  },
  risk: {
    title: 'Risk Detection',
    subtitle: 'Surges, bottlenecks, counter-flow turbulence, and safety risk classifications',
  },
  alerts: {
    title: 'Alerts & Notifications',
    subtitle: 'Threshold and AI-vision safety warnings with acknowledge & resolve workflows',
  },
  events: {
    title: 'Event Management',
    subtitle: 'Manage public gatherings, venues, monitoring zones, and maximum capacities',
  },
  reports: {
    title: 'Reports & Insights',
    subtitle: 'Historical performance summaries and downloadable CSV / PDF safety reports',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Alert thresholds, OpenCV sensitivity, simulation controls, and operator profile',
  },
};

export function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<number | undefined>(undefined);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [cameras, setCameras] = useState<CameraItem[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [risks, setRisks] = useState<RiskDetectionItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [samples, setSamples] = useState<VideoSampleItem[]>([]);
  const [videoJobs, setVideoJobs] = useState<VideoJobItem[]>([]);
  const [settings, setSettings] = useState<SettingsData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wsConnected, setWsConnected] = useState(false);

  // Account modal state
  const [showAccount, setShowAccount] = useState(false);
  const [authUser, setAuthUser] = useState<{ full_name: string; role: string; email: string } | null>(
    null
  );
  const [loginEmail, setLoginEmail] = useState('elena.vance@crowdsense.ai');
  const [loginPassword, setLoginPassword] = useState('crowdsense2026');
  const [loginMsg, setLoginMsg] = useState('');

  const selectedEventRef = useRef<number | undefined>(selectedEventId);
  selectedEventRef.current = selectedEventId;

  const loadAll = useCallback(async (explicitEventId?: number) => {
    try {
      const evList = await api.getEvents();
      setEvents(evList);
      const targetId =
        explicitEventId ??
        selectedEventRef.current ??
        evList.find((e) => e.status === 'active')?.id ??
        evList[0]?.id;

      if (targetId && targetId !== selectedEventRef.current) {
        setSelectedEventId(targetId);
      }

      const [ov, zList, cList, an, rList, aList, samp, jobs, cfg] = await Promise.all([
        api.getOverview(targetId),
        api.getZones(targetId),
        api.getCameras(targetId),
        api.getAnalytics(targetId),
        api.getRisks({ eventId: targetId }),
        api.getAlerts({ eventId: targetId }),
        api.getVideoSamples(),
        api.getVideoJobs(targetId),
        api.getSettings(),
      ]);

      setOverview(ov);
      setZones(zList);
      setCameras(cList);
      setAnalytics(an);
      setRisks(rList);
      setAlerts(aList);
      setSamples(samp);
      setVideoJobs(jobs);
      setSettings(cfg);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Unable to connect to CrowdSense AI backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // WebSocket live telemetry connection with clean fallback
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/live`;
    let ws: WebSocket | null = null;
    let closed = false;

    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        if (!closed) setWsConnected(true);
      };
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'telemetry_tick') {
            loadAll(selectedEventRef.current);
          }
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        if (!closed) setWsConnected(false);
      };
      ws.onerror = () => {
        if (!closed) setWsConnected(false);
      };
    } catch {
      setWsConnected(false);
    }

    return () => {
      closed = true;
      ws?.close();
    };
  }, [loadAll]);

  const handleSelectEvent = (id: number) => {
    setSelectedEventId(id);
    loadAll(id);
  };

  const handleAcknowledgeAlert = async (id: number) => {
    await api.acknowledgeAlert(id);
    await loadAll(selectedEventId);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginMsg('');
    try {
      const res = await api.login(loginEmail, loginPassword);
      setAuthUser(res.user);
      setLoginMsg('Signed in and session verified.');
    } catch (err: any) {
      setLoginMsg(err.message || 'Authentication failed.');
    }
  };

  const activeAlertsCount = alerts.filter((a) => a.status === 'active').length;
  const operatorName = authUser?.full_name || settings?.operator_name || 'Elena Vance';
  const operatorRole = authUser?.role || settings?.operator_role || 'Senior Safety Director';
  const meta = PAGE_META[section];

  return (
    <div className="min-h-screen flex bg-[#F8F7F4] text-[#1F201D]">
      <Sidebar
        activeSection={section}
        onSelect={setSection}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        activeAlertsCount={activeAlertsCount}
        operatorName={operatorName}
        operatorRole={operatorRole}
        onOpenAccount={() => setShowAccount(true)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          title={meta.title}
          subtitle={meta.subtitle}
          events={events}
          selectedEventId={selectedEventId}
          onSelectEvent={handleSelectEvent}
          wsConnected={wsConnected}
          alerts={alerts}
          zones={zones}
          cameras={cameras}
          onNavigate={setSection}
          onAcknowledgeAlert={handleAcknowledgeAlert}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto">
          {error && (
            <div className="mb-5 px-4 py-3 rounded-2xl bg-[#FBECEC] border border-[#ECC8C8] text-[#9E3535] text-[13px] flex items-center justify-between">
              <span>{error}</span>
              <button
                onClick={() => loadAll(selectedEventId)}
                className="text-[12px] font-medium underline ml-3"
              >
                Retry
              </button>
            </div>
          )}

          {section === 'overview' && (
            <OverviewPage
              overview={overview}
              loading={loading}
              onNavigate={setSection}
              onAcknowledgeAlert={handleAcknowledgeAlert}
            />
          )}

          {section === 'monitoring' && selectedEventId && (
            <LiveMonitoringPage
              eventId={selectedEventId}
              cameras={cameras}
              zones={zones}
              samples={samples}
              videoJobs={videoJobs}
              onRefresh={() => loadAll(selectedEventId)}
            />
          )}

          {section === 'analytics' && (
            <CrowdAnalyticsPage
              analytics={analytics}
              zones={zones}
              onRefresh={() => loadAll(selectedEventId)}
            />
          )}

          {section === 'risk' && <RiskDetectionPage risks={risks} />}

          {section === 'alerts' && (
            <AlertsPage alerts={alerts} onRefresh={() => loadAll(selectedEventId)} />
          )}

          {section === 'events' && (
            <EventsPage
              events={events}
              selectedEventId={selectedEventId}
              zones={zones}
              onSelectEvent={handleSelectEvent}
              onRefresh={() => loadAll(selectedEventId)}
            />
          )}

          {section === 'reports' && <ReportsPage eventId={selectedEventId} />}

          {section === 'settings' && (
            <SettingsPage settings={settings} onRefresh={() => loadAll(selectedEventId)} />
          )}
        </main>
      </div>

      {/* Operator Account / Auth Modal */}
      {showAccount && (
        <div className="fixed inset-0 z-50 bg-[#1F201D]/25 backdrop-blur-[1px] flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-[15px] font-semibold text-[#1F201D]">Operator Session</h3>
                <p className="text-[12px] text-[#63625C]">
                  {settings?.organization || 'Metropolitan Event Safety Authority'}
                </p>
              </div>
              <button onClick={() => setShowAccount(false)} className="text-[#918F87] hover:text-[#1F201D]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                />
              </div>
              {loginMsg && (
                <p className="text-[12px] text-[#4C6756] bg-[#EBF1ED] border border-[#D4E2D9] px-3 py-2 rounded-xl">
                  {loginMsg}
                </p>
              )}
              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-[#918F87]">Default: crowdsense2026</span>
                <button
                  type="submit"
                  className="px-4 h-9 rounded-xl bg-[#5A7665] text-white text-[12.5px] font-medium hover:bg-[#4B6556]"
                >
                  Verify Session
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

export default App;
