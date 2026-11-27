export type NavSection =
  | 'overview'
  | 'monitoring'
  | 'analytics'
  | 'risk'
  | 'alerts'
  | 'events'
  | 'reports'
  | 'settings';

export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Critical';
export type DataSourceType = 'simulated' | 'ai_cv' | 'manual' | 'sample_video' | 'uploaded_video' | 'threshold_rule';

export interface EventItem {
  id: number;
  name: string;
  location: string;
  venue_type: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'scheduled' | 'completed';
  expected_attendance: number;
  description: string;
  zone_count?: number;
  camera_count?: number;
  current_crowd?: number;
  active_alerts?: number;
}

export interface ZoneItem {
  id: number;
  event_id?: number;
  code: string;
  name: string;
  area_sqm: number;
  max_capacity: number;
  current_count: number;
  density_pct: number;
  density_level: RiskLevel;
  risk_level: RiskLevel;
  motion_index: number;
  data_source: DataSourceType;
  map_x: number;
  map_y: number;
  map_w: number;
  map_h: number;
}

export interface CameraItem {
  id: number;
  event_id: number;
  zone_id: number | null;
  name: string;
  code: string;
  location_label: string;
  status: string;
  source_type: DataSourceType;
  source_path: string;
  current_count: number;
  fps: number;
  resolution: string;
  preview_url: string;
  heatmap_url: string;
  updated_at: string;
  zone_name: string;
  zone_code: string;
  zone_max_capacity: number;
  zone_density_pct: number;
  zone_density_level: RiskLevel;
  zone_risk_level: RiskLevel;
  zone_motion_index: number;
}

export interface AlertItem {
  id: number;
  alert_code: string;
  event_id: number;
  zone_id: number | null;
  zone_name: string;
  zone_code?: string;
  risk_level: 'Moderate' | 'High' | 'Critical';
  category: string;
  title: string;
  description: string;
  recommended_action: string;
  status: 'active' | 'acknowledged' | 'resolved';
  source_type: DataSourceType;
  created_at: string;
  acknowledged_at?: string | null;
  resolved_at?: string | null;
  acknowledged_by?: string | null;
}

export interface RiskDetectionItem {
  id: number;
  event_id: number;
  zone_id: number;
  zone_name: string;
  zone_code: string;
  camera_id: number | null;
  risk_level: RiskLevel;
  pattern_type: string;
  title: string;
  reason: string;
  supporting_metrics: Record<string, any>;
  recommended_action: string;
  confidence: number;
  detection_source: 'ai_cv' | 'simulated';
  detected_at: string;
  is_active: boolean;
}

export interface OverviewResponse {
  event: EventItem | null;
  kpis: {
    total_active_cameras: number;
    total_cameras: number;
    current_crowd_count: number;
    average_crowd_density: number;
    active_safety_alerts: number;
    overall_safety_status: string;
    total_monitored_zones: number;
    ai_verified_zones: number;
  };
  zones: ZoneItem[];
  density_trend: { time: string; crowd_count: number; avg_density_pct: number }[];
  risk_distribution: Record<string, number>;
  recent_alerts: AlertItem[];
}

export interface VideoSampleItem {
  filename: string;
  label: string;
  path: string;
}

export interface VideoJobItem {
  id: number;
  event_id: number;
  camera_id: number | null;
  zone_id: number | null;
  zone_name: string;
  filename: string;
  source_kind: 'sample_video' | 'uploaded_video';
  engine_name: string;
  status: string;
  total_frames: number;
  processed_frames: number;
  avg_people_count: number;
  peak_people_count: number;
  peak_density_pct: number;
  motion_anomaly_score: number;
  risk_classification: RiskLevel;
  summary: {
    avg_density_per_sqm?: number;
    peak_density_per_sqm?: number;
    avg_motion_px_per_frame?: number;
    peak_motion_px_per_frame?: number;
    directional_turbulence?: number;
    surge_growth_pct?: number;
    total_hog_detections?: number;
    patterns_detected?: number;
    frame_timeline?: {
      frame_index: number;
      timestamp_sec: number;
      people_count: number;
      hog_detections: number;
      motion_magnitude: number;
      density_pct: number;
    }[];
    detected_patterns?: {
      pattern_type: string;
      risk_level: RiskLevel;
      title: string;
      reason: string;
      recommended_action: string;
    }[];
  };
  annotated_preview_url: string;
  heatmap_preview_url: string;
  created_at: string;
}

export interface SettingsData {
  moderate_threshold: number;
  high_threshold: number;
  critical_threshold: number;
  simulation_enabled: boolean;
  simulation_interval_sec: number;
  ai_confidence_threshold: number;
  operator_name: string;
  operator_role: string;
  organization: string;
}
