import type {
  AlertItem,
  CameraItem,
  EventItem,
  OverviewResponse,
  RiskDetectionItem,
  SettingsData,
  VideoJobItem,
  VideoSampleItem,
  ZoneItem,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      message = err.detail || message;
    } catch {
      // ignore non-json errors
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getOverview: (eventId?: number) =>
    request<OverviewResponse>(eventId ? `/api/overview?event_id=${eventId}` : '/api/overview'),

  getEvents: () => request<EventItem[]>('/api/events'),
  createEvent: (payload: Omit<EventItem, 'id'>) =>
    request<EventItem>('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateEvent: (id: number, payload: Partial<EventItem>) =>
    request<EventItem>(`/api/events/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteEvent: (id: number) =>
    request<{ deleted: boolean }>(`/api/events/${id}`, { method: 'DELETE' }),

  getZones: (eventId?: number) =>
    request<ZoneItem[]>(eventId ? `/api/zones?event_id=${eventId}` : '/api/zones'),
  createZone: (payload: {
    event_id: number;
    name: string;
    code: string;
    area_sqm: number;
    max_capacity: number;
  }) =>
    request<ZoneItem>('/api/zones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateZone: (id: number, payload: Partial<ZoneItem>) =>
    request<ZoneItem>(`/api/zones/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteZone: (id: number) =>
    request<{ deleted: boolean }>(`/api/zones/${id}`, { method: 'DELETE' }),

  getCameras: (eventId?: number) =>
    request<CameraItem[]>(eventId ? `/api/cameras?event_id=${eventId}` : '/api/cameras'),
  createCamera: (payload: {
    event_id: number;
    zone_id: number | null;
    name: string;
    code: string;
    location_label: string;
  }) =>
    request<CameraItem>('/api/cameras', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateCamera: (id: number, payload: Partial<CameraItem>) =>
    request<CameraItem>(`/api/cameras/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteCamera: (id: number) =>
    request<{ deleted: boolean }>(`/api/cameras/${id}`, { method: 'DELETE' }),
  resetCameraSimulation: (id: number) =>
    request<{ reset: boolean }>(`/api/cameras/${id}/reset-simulation`, { method: 'POST' }),

  getAnalytics: (eventId?: number) =>
    request<any>(eventId ? `/api/analytics?event_id=${eventId}` : '/api/analytics'),

  getRisks: (params?: { eventId?: number; riskLevel?: string; source?: string }) => {
    const qs = new URLSearchParams();
    if (params?.eventId) qs.set('event_id', String(params.eventId));
    if (params?.riskLevel && params.riskLevel !== 'All') qs.set('risk_level', params.riskLevel);
    if (params?.source && params.source !== 'All') qs.set('source', params.source);
    const query = qs.toString();
    return request<RiskDetectionItem[]>(query ? `/api/risks?${query}` : '/api/risks');
  },

  getAlerts: (params?: { eventId?: number; status?: string; riskLevel?: string; dateFrom?: string }) => {
    const qs = new URLSearchParams();
    if (params?.eventId) qs.set('event_id', String(params.eventId));
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    if (params?.riskLevel && params.riskLevel !== 'All') qs.set('risk_level', params.riskLevel);
    if (params?.dateFrom) qs.set('date_from', params.dateFrom);
    const query = qs.toString();
    return request<AlertItem[]>(query ? `/api/alerts?${query}` : '/api/alerts');
  },
  acknowledgeAlert: (id: number) =>
    request<{ acknowledged: boolean }>(`/api/alerts/${id}/acknowledge`, { method: 'POST' }),
  resolveAlert: (id: number) =>
    request<{ resolved: boolean }>(`/api/alerts/${id}/resolve`, { method: 'POST' }),

  getVideoSamples: () => request<VideoSampleItem[]>('/api/video/samples'),
  getVideoJobs: (eventId?: number) =>
    request<VideoJobItem[]>(eventId ? `/api/video/jobs?event_id=${eventId}` : '/api/video/jobs'),
  analyzeVideo: (formData: FormData) =>
    request<VideoJobItem>('/api/video/analyze', {
      method: 'POST',
      body: formData,
    }),

  getReportsSummary: (eventId?: number, days = 7) => {
    const qs = new URLSearchParams();
    if (eventId) qs.set('event_id', String(eventId));
    qs.set('days', String(days));
    return request<any>(`/api/reports/summary?${qs.toString()}`);
  },

  getSettings: () => request<SettingsData>('/api/settings'),
  updateSettings: (payload: SettingsData) =>
    request<SettingsData>('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  triggerTick: () => request<any>('/api/simulation/tick', { method: 'POST' }),

  login: (email: string, password: string) =>
    request<{ token: string; user: { id: number; email: string; full_name: string; role: string } }>(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      }
    ),
};
