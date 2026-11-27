from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    location = Column(String(160), nullable=False)
    venue_type = Column(String(80), nullable=False, default="Stadium")
    start_date = Column(String(32), nullable=False)
    end_date = Column(String(32), nullable=False)
    status = Column(String(32), nullable=False, default="active")
    expected_attendance = Column(Integer, nullable=False, default=15000)
    description = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    zones = relationship("Zone", back_populates="event", cascade="all, delete-orphan")
    cameras = relationship("Camera", back_populates="event", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="event", cascade="all, delete-orphan")


class Zone(Base):
    __tablename__ = "zones"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    code = Column(String(24), nullable=False)
    area_sqm = Column(Float, nullable=False, default=500.0)
    max_capacity = Column(Integer, nullable=False, default=1000)
    current_count = Column(Integer, nullable=False, default=0)
    density_pct = Column(Float, nullable=False, default=0.0)
    density_level = Column(String(24), nullable=False, default="Low")
    risk_level = Column(String(24), nullable=False, default="Low")
    motion_index = Column(Float, nullable=False, default=0.25)
    data_source = Column(String(32), nullable=False, default="simulated")
    # Venue map normalized coordinates (0..100) for clean SVG venue layout
    map_x = Column(Float, nullable=False, default=10.0)
    map_y = Column(Float, nullable=False, default=10.0)
    map_w = Column(Float, nullable=False, default=26.0)
    map_h = Column(Float, nullable=False, default=32.0)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    event = relationship("Event", back_populates="zones")
    cameras = relationship("Camera", back_populates="zone")


class Camera(Base):
    __tablename__ = "cameras"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    zone_id = Column(Integer, ForeignKey("zones.id", ondelete="SET NULL"), nullable=True, index=True)
    name = Column(String(120), nullable=False)
    code = Column(String(32), nullable=False)
    location_label = Column(String(160), nullable=False, default="")
    status = Column(String(24), nullable=False, default="online")
    source_type = Column(String(32), nullable=False, default="simulated")
    source_path = Column(String(300), nullable=False, default="")
    current_count = Column(Integer, nullable=False, default=0)
    fps = Column(Float, nullable=False, default=24.0)
    resolution = Column(String(32), nullable=False, default="1920x1080")
    preview_url = Column(String(300), nullable=False, default="")
    heatmap_url = Column(String(300), nullable=False, default="")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    event = relationship("Event", back_populates="cameras")
    zone = relationship("Zone", back_populates="cameras")


class DensityReading(Base):
    __tablename__ = "density_readings"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    zone_id = Column(Integer, ForeignKey("zones.id", ondelete="CASCADE"), nullable=False, index=True)
    camera_id = Column(Integer, ForeignKey("cameras.id", ondelete="SET NULL"), nullable=True)
    timestamp = Column(DateTime(timezone=True), default=utcnow, index=True)
    crowd_count = Column(Integer, nullable=False)
    density_per_sqm = Column(Float, nullable=False)
    capacity_pct = Column(Float, nullable=False)
    density_level = Column(String(24), nullable=False)
    motion_score = Column(Float, nullable=False, default=0.0)
    source_type = Column(String(32), nullable=False, default="simulated")


class RiskDetection(Base):
    __tablename__ = "risk_detections"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    zone_id = Column(Integer, ForeignKey("zones.id", ondelete="CASCADE"), nullable=False, index=True)
    camera_id = Column(Integer, ForeignKey("cameras.id", ondelete="SET NULL"), nullable=True)
    risk_level = Column(String(24), nullable=False, index=True)
    pattern_type = Column(String(48), nullable=False)
    title = Column(String(180), nullable=False)
    reason = Column(Text, nullable=False)
    supporting_metrics = Column(Text, nullable=False, default="{}")
    recommended_action = Column(Text, nullable=False)
    confidence = Column(Float, nullable=False, default=0.84)
    detection_source = Column(String(32), nullable=False, default="simulated")
    detected_at = Column(DateTime(timezone=True), default=utcnow, index=True)
    is_active = Column(Boolean, nullable=False, default=True)


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    alert_code = Column(String(24), nullable=False, unique=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    zone_id = Column(Integer, ForeignKey("zones.id", ondelete="SET NULL"), nullable=True, index=True)
    risk_level = Column(String(24), nullable=False, index=True)
    category = Column(String(64), nullable=False)
    title = Column(String(180), nullable=False)
    description = Column(Text, nullable=False)
    recommended_action = Column(Text, nullable=False)
    status = Column(String(24), nullable=False, default="active", index=True)
    source_type = Column(String(32), nullable=False, default="simulated")
    created_at = Column(DateTime(timezone=True), default=utcnow, index=True)
    acknowledged_at = Column(DateTime(timezone=True), nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    acknowledged_by = Column(String(120), nullable=True)

    event = relationship("Event", back_populates="alerts")


class VideoAnalysisJob(Base):
    __tablename__ = "video_analysis_jobs"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    camera_id = Column(Integer, ForeignKey("cameras.id", ondelete="SET NULL"), nullable=True)
    zone_id = Column(Integer, ForeignKey("zones.id", ondelete="SET NULL"), nullable=True)
    filename = Column(String(240), nullable=False)
    source_kind = Column(String(32), nullable=False, default="uploaded_video")
    engine_name = Column(String(120), nullable=False)
    status = Column(String(24), nullable=False, default="completed")
    total_frames = Column(Integer, nullable=False, default=0)
    processed_frames = Column(Integer, nullable=False, default=0)
    avg_people_count = Column(Float, nullable=False, default=0.0)
    peak_people_count = Column(Integer, nullable=False, default=0)
    peak_density_pct = Column(Float, nullable=False, default=0.0)
    motion_anomaly_score = Column(Float, nullable=False, default=0.0)
    risk_classification = Column(String(24), nullable=False, default="Low")
    summary_json = Column(Text, nullable=False, default="{}")
    annotated_preview_url = Column(String(300), nullable=False, default="")
    heatmap_preview_url = Column(String(300), nullable=False, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class AppSetting(Base):
    __tablename__ = "app_settings"

    key = Column(String(80), primary_key=True)
    value = Column(String(500), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(160), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    role = Column(String(64), nullable=False, default="Safety Operations Lead")
    password_hash = Column(String(256), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
