from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class EventBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    location: str = Field(..., min_length=2, max_length=160)
    venue_type: str = Field(default="Stadium", max_length=80)
    start_date: str
    end_date: str
    status: str = Field(default="active")
    expected_attendance: int = Field(default=15000, ge=10)
    description: str = ""


class EventCreate(EventBase):
    pass


class EventUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    location: Optional[str] = Field(default=None, min_length=2, max_length=160)
    venue_type: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    status: Optional[str] = None
    expected_attendance: Optional[int] = Field(default=None, ge=10)
    description: Optional[str] = None


class EventOut(EventBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class ZoneBase(BaseModel):
    event_id: int
    name: str = Field(..., min_length=2, max_length=120)
    code: str = Field(..., min_length=1, max_length=24)
    area_sqm: float = Field(default=500.0, gt=1.0)
    max_capacity: int = Field(default=1000, ge=5)
    map_x: float = 10.0
    map_y: float = 10.0
    map_w: float = 26.0
    map_h: float = 32.0


class ZoneCreate(ZoneBase):
    pass


class ZoneUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    area_sqm: Optional[float] = Field(default=None, gt=1.0)
    max_capacity: Optional[int] = Field(default=None, ge=5)
    current_count: Optional[int] = Field(default=None, ge=0)
    map_x: Optional[float] = None
    map_y: Optional[float] = None
    map_w: Optional[float] = None
    map_h: Optional[float] = None


class ZoneOut(ZoneBase):
    id: int
    current_count: int
    density_pct: float
    density_level: str
    risk_level: str
    motion_index: float
    data_source: str
    updated_at: datetime

    class Config:
        from_attributes = True


class CameraBase(BaseModel):
    event_id: int
    zone_id: Optional[int] = None
    name: str = Field(..., min_length=2, max_length=120)
    code: str = Field(..., min_length=2, max_length=32)
    location_label: str = ""
    status: str = "online"
    source_type: str = "simulated"
    source_path: str = ""
    fps: float = 24.0
    resolution: str = "1920x1080"


class CameraCreate(CameraBase):
    pass


class CameraUpdate(BaseModel):
    zone_id: Optional[int] = None
    name: Optional[str] = None
    location_label: Optional[str] = None
    status: Optional[str] = None
    source_type: Optional[str] = None


class CameraOut(CameraBase):
    id: int
    current_count: int
    preview_url: str
    heatmap_url: str
    updated_at: datetime
    zone_name: Optional[str] = None
    zone_density_pct: Optional[float] = None
    zone_density_level: Optional[str] = None
    zone_risk_level: Optional[str] = None

    class Config:
        from_attributes = True


class AlertOut(BaseModel):
    id: int
    alert_code: str
    event_id: int
    zone_id: Optional[int]
    zone_name: Optional[str] = None
    risk_level: str
    category: str
    title: str
    description: str
    recommended_action: str
    status: str
    source_type: str
    created_at: datetime
    acknowledged_at: Optional[datetime]
    resolved_at: Optional[datetime]
    acknowledged_by: Optional[str]

    class Config:
        from_attributes = True


class RiskDetectionOut(BaseModel):
    id: int
    event_id: int
    zone_id: int
    zone_name: Optional[str] = None
    camera_id: Optional[int]
    risk_level: str
    pattern_type: str
    title: str
    reason: str
    supporting_metrics: Dict[str, Any]
    recommended_action: str
    confidence: float
    detection_source: str
    detected_at: datetime
    is_active: bool


class VideoAnalysisOut(BaseModel):
    id: int
    event_id: int
    camera_id: Optional[int]
    zone_id: Optional[int]
    zone_name: Optional[str] = None
    filename: str
    source_kind: str
    engine_name: str
    status: str
    total_frames: int
    processed_frames: int
    avg_people_count: float
    peak_people_count: int
    peak_density_pct: float
    motion_anomaly_score: float
    risk_classification: str
    summary: Dict[str, Any]
    annotated_preview_url: str
    heatmap_preview_url: str
    created_at: datetime


class SettingsPayload(BaseModel):
    moderate_threshold: int = Field(default=60, ge=10, le=95)
    high_threshold: int = Field(default=80, ge=20, le=98)
    critical_threshold: int = Field(default=92, ge=30, le=100)
    simulation_enabled: bool = True
    simulation_interval_sec: int = Field(default=4, ge=2, le=60)
    ai_confidence_threshold: float = Field(default=0.45, ge=0.1, le=0.95)
    operator_name: str = "Elena Vance"
    operator_role: str = "Senior Safety Director"
    organization: str = "Metropolitan Event Safety Authority"


class LoginRequest(BaseModel):
    email: str
    password: str
