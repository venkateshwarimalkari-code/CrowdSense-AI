import json
import os
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from itsdangerous import URLSafeSerializer
from sqlalchemy.orm import Session

from ai.cv_analyzer import OpenCVHybridAnalyzer
from ai.sample_generator import ensure_sample_videos
from database import get_db
from models.orm import (
    Alert,
    AppSetting,
    Camera,
    DensityReading,
    Event,
    RiskDetection,
    User,
    VideoAnalysisJob,
    Zone,
)
from models.schemas import (
    CameraCreate,
    CameraUpdate,
    EventCreate,
    EventUpdate,
    LoginRequest,
    SettingsPayload,
    ZoneCreate,
    ZoneUpdate,
)
from services.reports_service import build_report_summary, generate_csv_report, generate_pdf_report
from services.seed import classify_density, hash_password
from services.simulator import advance_simulation_tick, get_thresholds

router = APIRouter(prefix="/api")

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOADS_DIR = BASE_DIR / "uploads"
PREVIEWS_DIR = UPLOADS_DIR / "previews"
SAMPLES_DIR = BASE_DIR / "assets" / "samples"

UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)

_serializer = URLSafeSerializer(os.environ.get("CROWDSENSE_SECRET", "crowdsense-local-dev-key"))


def _resolve_event(db: Session, event_id: Optional[int]) -> Optional[Event]:
    if event_id is not None:
        ev = db.query(Event).filter(Event.id == event_id).first()
        if ev:
            return ev
    return db.query(Event).filter(Event.status == "active").first() or db.query(Event).first()


@router.get("/health")
def health_check():
    return {"status": "ok", "service": "CrowdSense AI Backend", "timestamp": datetime.now(timezone.utc).isoformat()}


@router.post("/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user or user.password_hash != hash_password(payload.password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = _serializer.dumps({"user_id": user.id, "email": user.email, "role": user.role})
    return {
        "token": token,
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
        },
    }


@router.get("/overview")
def get_overview(event_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    event = _resolve_event(db, event_id)
    if not event:
        return {"event": None, "kpis": {}, "zones": [], "density_trend": [], "recent_alerts": [], "risk_distribution": {}}

    zones = db.query(Zone).filter(Zone.event_id == event.id).order_by(Zone.code.asc()).all()
    cameras = db.query(Camera).filter(Camera.event_id == event.id).all()
    alerts = db.query(Alert).filter(Alert.event_id == event.id).order_by(Alert.created_at.desc()).all()
    readings = (
        db.query(DensityReading)
        .filter(DensityReading.event_id == event.id)
        .order_by(DensityReading.timestamp.asc())
        .all()
    )

    active_cameras = sum(1 for c in cameras if c.status in ("online", "analyzing"))
    total_crowd = sum(z.current_count for z in zones)
    avg_density = round(sum(z.density_pct for z in zones) / max(1, len(zones)), 1)
    active_alerts = [a for a in alerts if a.status == "active"]

    levels = [z.risk_level for z in zones]
    if "Critical" in levels:
        overall_status = "Critical"
    elif "High" in levels or len(active_alerts) >= 2:
        overall_status = "Elevated"
    elif "Moderate" in levels:
        overall_status = "Guarded"
    else:
        overall_status = "Normal"

    # Build time trend buckets
    buckets = {}
    for r in readings[-160:]:
        label = r.timestamp.strftime("%H:%M")
        if label not in buckets:
            buckets[label] = {"counts": [], "pcts": []}
        buckets[label]["counts"].append(r.crowd_count)
        buckets[label]["pcts"].append(r.capacity_pct)

    density_trend = [
        {
            "time": k,
            "crowd_count": sum(v["counts"]),
            "avg_density_pct": round(sum(v["pcts"]) / len(v["pcts"]), 1),
        }
        for k, v in list(buckets.items())[-12:]
    ]

    risk_dist = {"Low": 0, "Moderate": 0, "High": 0, "Critical": 0}
    for z in zones:
        risk_dist[z.risk_level] = risk_dist.get(z.risk_level, 0) + 1

    zone_map = {z.id: z for z in zones}
    recent_alerts = [
        {
            "id": a.id,
            "alert_code": a.alert_code,
            "zone_id": a.zone_id,
            "zone_name": zone_map[a.zone_id].name if a.zone_id in zone_map else "Venue-Wide",
            "risk_level": a.risk_level,
            "category": a.category,
            "title": a.title,
            "description": a.description,
            "status": a.status,
            "source_type": a.source_type,
            "created_at": a.created_at.isoformat(),
        }
        for a in alerts[:5]
    ]

    ai_zones_count = sum(1 for z in zones if z.data_source == "ai_cv")

    return {
        "event": {
            "id": event.id,
            "name": event.name,
            "location": event.location,
            "venue_type": event.venue_type,
            "start_date": event.start_date,
            "end_date": event.end_date,
            "status": event.status,
            "expected_attendance": event.expected_attendance,
            "description": event.description,
        },
        "kpis": {
            "total_active_cameras": active_cameras,
            "total_cameras": len(cameras),
            "current_crowd_count": total_crowd,
            "average_crowd_density": avg_density,
            "active_safety_alerts": len(active_alerts),
            "overall_safety_status": overall_status,
            "total_monitored_zones": len(zones),
            "ai_verified_zones": ai_zones_count,
        },
        "zones": [
            {
                "id": z.id,
                "code": z.code,
                "name": z.name,
                "area_sqm": z.area_sqm,
                "max_capacity": z.max_capacity,
                "current_count": z.current_count,
                "density_pct": z.density_pct,
                "density_level": z.density_level,
                "risk_level": z.risk_level,
                "motion_index": z.motion_index,
                "data_source": z.data_source,
                "map_x": z.map_x,
                "map_y": z.map_y,
                "map_w": z.map_w,
                "map_h": z.map_h,
            }
            for z in zones
        ],
        "density_trend": density_trend,
        "risk_distribution": risk_dist,
        "recent_alerts": recent_alerts,
    }


# ---------------- EVENTS ---------------- #
@router.get("/events")
def list_events(db: Session = Depends(get_db)):
    events = db.query(Event).order_by(Event.id.asc()).all()
    results = []
    for ev in events:
        zones = db.query(Zone).filter(Zone.event_id == ev.id).all()
        cams = db.query(Camera).filter(Camera.event_id == ev.id).all()
        active_alerts = db.query(Alert).filter(Alert.event_id == ev.id, Alert.status == "active").count()
        results.append(
            {
                "id": ev.id,
                "name": ev.name,
                "location": ev.location,
                "venue_type": ev.venue_type,
                "start_date": ev.start_date,
                "end_date": ev.end_date,
                "status": ev.status,
                "expected_attendance": ev.expected_attendance,
                "description": ev.description,
                "created_at": ev.created_at.isoformat(),
                "zone_count": len(zones),
                "camera_count": len(cams),
                "current_crowd": sum(z.current_count for z in zones),
                "active_alerts": active_alerts,
            }
        )
    return results


@router.post("/events")
def create_event(payload: EventCreate, db: Session = Depends(get_db)):
    ev = Event(**payload.model_dump())
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return ev


@router.put("/events/{event_id}")
def update_event(event_id: int, payload: EventUpdate, db: Session = Depends(get_db)):
    ev = db.query(Event).filter(Event.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(ev, k, v)
    db.commit()
    db.refresh(ev)
    return ev


@router.delete("/events/{event_id}")
def delete_event(event_id: int, db: Session = Depends(get_db)):
    ev = db.query(Event).filter(Event.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    db.delete(ev)
    db.commit()
    return {"deleted": True, "id": event_id}


# ---------------- ZONES ---------------- #
@router.get("/zones")
def list_zones(event_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    q = db.query(Zone)
    if event_id is not None:
        q = q.filter(Zone.event_id == event_id)
    return q.order_by(Zone.code.asc()).all()


@router.post("/zones")
def create_zone(payload: ZoneCreate, db: Session = Depends(get_db)):
    ev = db.query(Event).filter(Event.id == payload.event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Parent event not found")
    existing_count = db.query(Zone).filter(Zone.event_id == payload.event_id).count()
    # Auto-place clean non-overlapping map tile if default coordinates passed
    mx = payload.map_x
    my = payload.map_y
    if mx == 10.0 and my == 10.0 and existing_count > 0:
        col = existing_count % 3
        row = (existing_count // 3) % 2
        mx = 8.0 + col * 30.0
        my = 8.0 + row * 44.0

    zone = Zone(
        event_id=payload.event_id,
        name=payload.name,
        code=payload.code,
        area_sqm=payload.area_sqm,
        max_capacity=payload.max_capacity,
        current_count=0,
        density_pct=0.0,
        density_level="Low",
        risk_level="Low",
        motion_index=0.15,
        data_source="manual",
        map_x=mx,
        map_y=my,
        map_w=payload.map_w,
        map_h=payload.map_h,
    )
    db.add(zone)
    db.commit()
    db.refresh(zone)
    return zone


@router.put("/zones/{zone_id}")
def update_zone(zone_id: int, payload: ZoneUpdate, db: Session = Depends(get_db)):
    zone = db.query(Zone).filter(Zone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Zone not found")
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(zone, k, v)
    cfg = get_thresholds(db)
    zone.density_pct = round((zone.current_count / max(1, zone.max_capacity)) * 100.0, 1)
    level = classify_density(zone.density_pct, cfg["moderate"], cfg["high"], cfg["critical"])
    zone.density_level = level
    zone.risk_level = level
    db.commit()
    db.refresh(zone)
    return zone


@router.delete("/zones/{zone_id}")
def delete_zone(zone_id: int, db: Session = Depends(get_db)):
    zone = db.query(Zone).filter(Zone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Zone not found")
    db.delete(zone)
    db.commit()
    return {"deleted": True, "id": zone_id}


# ---------------- CAMERAS ---------------- #
@router.get("/cameras")
def list_cameras(event_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    q = db.query(Camera)
    if event_id is not None:
        q = q.filter(Camera.event_id == event_id)
    cams = q.order_by(Camera.id.asc()).all()
    zones = {z.id: z for z in db.query(Zone).all()}
    out = []
    for c in cams:
        z = zones.get(c.zone_id)
        out.append(
            {
                "id": c.id,
                "event_id": c.event_id,
                "zone_id": c.zone_id,
                "name": c.name,
                "code": c.code,
                "location_label": c.location_label,
                "status": c.status,
                "source_type": c.source_type,
                "source_path": c.source_path,
                "current_count": c.current_count,
                "fps": c.fps,
                "resolution": c.resolution,
                "preview_url": c.preview_url,
                "heatmap_url": c.heatmap_url,
                "updated_at": c.updated_at.isoformat() if c.updated_at else "",
                "zone_name": z.name if z else "Unassigned",
                "zone_code": z.code if z else "-",
                "zone_max_capacity": z.max_capacity if z else 0,
                "zone_density_pct": z.density_pct if z else 0.0,
                "zone_density_level": z.density_level if z else "Low",
                "zone_risk_level": z.risk_level if z else "Low",
                "zone_motion_index": z.motion_index if z else 0.0,
            }
        )
    return out


@router.post("/cameras")
def create_camera(payload: CameraCreate, db: Session = Depends(get_db)):
    cam = Camera(**payload.model_dump())
    db.add(cam)
    db.commit()
    db.refresh(cam)
    return cam


@router.put("/cameras/{camera_id}")
def update_camera(camera_id: int, payload: CameraUpdate, db: Session = Depends(get_db)):
    cam = db.query(Camera).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(cam, k, v)
    db.commit()
    db.refresh(cam)
    return cam


@router.delete("/cameras/{camera_id}")
def delete_camera(camera_id: int, db: Session = Depends(get_db)):
    cam = db.query(Camera).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")
    db.delete(cam)
    db.commit()
    return {"deleted": True, "id": camera_id}


@router.post("/cameras/{camera_id}/reset-simulation")
def reset_camera_to_simulation(camera_id: int, db: Session = Depends(get_db)):
    cam = db.query(Camera).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")
    cam.source_type = "simulated"
    cam.source_path = ""
    cam.preview_url = ""
    cam.heatmap_url = ""
    cam.status = "online"
    if cam.zone_id:
        z = db.query(Zone).filter(Zone.id == cam.zone_id).first()
        if z:
            z.data_source = "simulated"
    db.commit()
    return {"reset": True, "camera_id": camera_id}


# ---------------- CROWD ANALYTICS ---------------- #
@router.get("/analytics")
def get_crowd_analytics(event_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    event = _resolve_event(db, event_id)
    if not event:
        return {"event": None, "zones": [], "timeline": [], "approaching_limits": []}

    zones = db.query(Zone).filter(Zone.event_id == event.id).order_by(Zone.density_pct.desc()).all()
    readings = (
        db.query(DensityReading)
        .filter(DensityReading.event_id == event.id)
        .order_by(DensityReading.timestamp.asc())
        .all()
    )

    approaching = [z for z in zones if z.density_pct >= 65.0]
    zone_histories = {}
    for z in zones:
        zr = [r for r in readings if r.zone_id == z.id][-10:]
        zone_histories[z.id] = [
            {"time": r.timestamp.strftime("%H:%M"), "density_pct": r.capacity_pct, "count": r.crowd_count}
            for r in zr
        ]

    return {
        "event": {"id": event.id, "name": event.name, "location": event.location},
        "summary": {
            "total_people": sum(z.current_count for z in zones),
            "total_capacity": sum(z.max_capacity for z in zones),
            "utilization_pct": round(
                (sum(z.current_count for z in zones) / max(1, sum(z.max_capacity for z in zones))) * 100.0, 1
            ),
            "zones_near_limit": len(approaching),
        },
        "zones": [
            {
                "id": z.id,
                "code": z.code,
                "name": z.name,
                "area_sqm": z.area_sqm,
                "max_capacity": z.max_capacity,
                "current_count": z.current_count,
                "density_per_sqm": round(z.current_count / max(1.0, z.area_sqm), 3),
                "density_pct": z.density_pct,
                "density_level": z.density_level,
                "risk_level": z.risk_level,
                "motion_index": z.motion_index,
                "data_source": z.data_source,
                "history": zone_histories.get(z.id, []),
            }
            for z in zones
        ],
    }


# ---------------- RISK DETECTION ---------------- #
@router.get("/risks")
def list_risks(
    event_id: Optional[int] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    source: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(RiskDetection)
    if event_id is not None:
        q = q.filter(RiskDetection.event_id == event_id)
    if risk_level and risk_level != "All":
        q = q.filter(RiskDetection.risk_level == risk_level)
    if source and source != "All":
        q = q.filter(RiskDetection.detection_source == source)

    risks = q.order_by(RiskDetection.detected_at.desc()).limit(60).all()
    zones = {z.id: z for z in db.query(Zone).all()}
    return [
        {
            "id": r.id,
            "event_id": r.event_id,
            "zone_id": r.zone_id,
            "zone_name": zones[r.zone_id].name if r.zone_id in zones else "Unknown Zone",
            "zone_code": zones[r.zone_id].code if r.zone_id in zones else "-",
            "camera_id": r.camera_id,
            "risk_level": r.risk_level,
            "pattern_type": r.pattern_type,
            "title": r.title,
            "reason": r.reason,
            "supporting_metrics": json.loads(r.supporting_metrics or "{}"),
            "recommended_action": r.recommended_action,
            "confidence": r.confidence,
            "detection_source": r.detection_source,
            "detected_at": r.detected_at.isoformat(),
            "is_active": r.is_active,
        }
        for r in risks
    ]


# ---------------- ALERTS ---------------- #
@router.get("/alerts")
def list_alerts(
    event_id: Optional[int] = Query(default=None),
    status: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Alert)
    if event_id is not None:
        q = q.filter(Alert.event_id == event_id)
    if status and status != "All":
        q = q.filter(Alert.status == status.lower())
    if risk_level and risk_level != "All":
        q = q.filter(Alert.risk_level == risk_level)
    alerts = q.order_by(Alert.created_at.desc()).all()

    if date_from:
        alerts = [a for a in alerts if a.created_at.strftime("%Y-%m-%d") >= date_from]

    zones = {z.id: z for z in db.query(Zone).all()}
    return [
        {
            "id": a.id,
            "alert_code": a.alert_code,
            "event_id": a.event_id,
            "zone_id": a.zone_id,
            "zone_name": zones[a.zone_id].name if a.zone_id in zones else "Venue-Wide",
            "zone_code": zones[a.zone_id].code if a.zone_id in zones else "-",
            "risk_level": a.risk_level,
            "category": a.category,
            "title": a.title,
            "description": a.description,
            "recommended_action": a.recommended_action,
            "status": a.status,
            "source_type": a.source_type,
            "created_at": a.created_at.isoformat(),
            "acknowledged_at": a.acknowledged_at.isoformat() if a.acknowledged_at else None,
            "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None,
            "acknowledged_by": a.acknowledged_by,
        }
        for a in alerts
    ]


@router.post("/alerts/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int, db: Session = Depends(get_db)):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    op_row = db.query(AppSetting).filter(AppSetting.key == "operator_name").first()
    alert.status = "acknowledged"
    alert.acknowledged_at = datetime.now(timezone.utc)
    alert.acknowledged_by = op_row.value if op_row else "Safety Operator"
    db.commit()
    return {"acknowledged": True, "id": alert_id, "status": alert.status}


@router.post("/alerts/{alert_id}/resolve")
def resolve_alert(alert_id: int, db: Session = Depends(get_db)):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    now = datetime.now(timezone.utc)
    if not alert.acknowledged_at:
        alert.acknowledged_at = now
    alert.status = "resolved"
    alert.resolved_at = now
    db.commit()
    return {"resolved": True, "id": alert_id, "status": alert.status}


# ---------------- VIDEO ANALYSIS (REAL CV) ---------------- #
@router.get("/video/samples")
def list_sample_videos():
    return ensure_sample_videos(SAMPLES_DIR)


@router.get("/video/jobs")
def list_video_jobs(event_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    q = db.query(VideoAnalysisJob)
    if event_id is not None:
        q = q.filter(VideoAnalysisJob.event_id == event_id)
    jobs = q.order_by(VideoAnalysisJob.created_at.desc()).limit(25).all()
    zones = {z.id: z for z in db.query(Zone).all()}
    return [
        {
            "id": j.id,
            "event_id": j.event_id,
            "camera_id": j.camera_id,
            "zone_id": j.zone_id,
            "zone_name": zones[j.zone_id].name if j.zone_id in zones else "Unassigned",
            "filename": j.filename,
            "source_kind": j.source_kind,
            "engine_name": j.engine_name,
            "status": j.status,
            "total_frames": j.total_frames,
            "processed_frames": j.processed_frames,
            "avg_people_count": j.avg_people_count,
            "peak_people_count": j.peak_people_count,
            "peak_density_pct": j.peak_density_pct,
            "motion_anomaly_score": j.motion_anomaly_score,
            "risk_classification": j.risk_classification,
            "summary": json.loads(j.summary_json or "{}"),
            "annotated_preview_url": j.annotated_preview_url,
            "heatmap_preview_url": j.heatmap_preview_url,
            "created_at": j.created_at.isoformat(),
        }
        for j in jobs
    ]


@router.post("/video/analyze")
async def analyze_video_endpoint(
    event_id: int = Form(...),
    zone_id: Optional[int] = Form(default=None),
    camera_id: Optional[int] = Form(default=None),
    sample_filename: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
):
    if not file and not sample_filename:
        raise HTTPException(status_code=400, detail="Provide either an uploaded video file or a sample_filename.")

    zone = db.query(Zone).filter(Zone.id == zone_id).first() if zone_id else None
    if not zone:
        zone = db.query(Zone).filter(Zone.event_id == event_id).first()

    cam = db.query(Camera).filter(Camera.id == camera_id).first() if camera_id else None
    if not cam and zone:
        cam = db.query(Camera).filter(Camera.zone_id == zone.id).first()

    job_tag = uuid.uuid4().hex[:10]
    if file is not None:
        ext = Path(file.filename or "upload.mp4").suffix or ".mp4"
        dest_path = UPLOADS_DIR / f"upload_{job_tag}{ext}"
        with open(dest_path, "wb") as out_f:
            shutil.copyfileobj(file.file, out_f)
        source_kind = "uploaded_video"
        display_filename = file.filename or dest_path.name
        video_path = str(dest_path)
    else:
        ensure_sample_videos(SAMPLES_DIR)
        sample_path = SAMPLES_DIR / Path(sample_filename).name
        if not sample_path.exists():
            raise HTTPException(status_code=404, detail="Requested sample video not found.")
        source_kind = "sample_video"
        display_filename = sample_path.name
        video_path = str(sample_path)

    cfg = get_thresholds(db)
    analyzer = OpenCVHybridAnalyzer(confidence_threshold=cfg["ai_confidence_threshold"])
    zone_area = zone.area_sqm if zone else 500.0
    zone_cap = zone.max_capacity if zone else 100

    # For visual clarity on small sample clips (18-26 actors), compute both raw count and capacity pct
    # Note: if user uploads video into a 950-capacity stadium zone, we still accurately report real detected people count.
    try:
        result = analyzer.analyze_video(
            video_path=video_path,
            zone_area_sqm=zone_area,
            zone_max_capacity=zone_cap,
            preview_dir=str(PREVIEWS_DIR),
            job_tag=job_tag,
            thresholds=cfg,
        )
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Video analysis failed: {exc}")

    annotated_url = f"/static/previews/{result.annotated_preview_filename}" if result.annotated_preview_filename else ""
    heatmap_url = f"/static/previews/{result.heatmap_preview_filename}" if result.heatmap_preview_filename else ""

    summary_payload = {
        **result.summary,
        "frame_timeline": result.frame_timeline,
        "detected_patterns": result.detected_patterns,
    }

    job = VideoAnalysisJob(
        event_id=event_id,
        camera_id=cam.id if cam else None,
        zone_id=zone.id if zone else None,
        filename=display_filename,
        source_kind=source_kind,
        engine_name=result.engine_name,
        status="completed",
        total_frames=result.total_frames,
        processed_frames=result.processed_frames,
        avg_people_count=result.avg_people_count,
        peak_people_count=result.peak_people_count,
        peak_density_pct=result.peak_density_pct,
        motion_anomaly_score=result.motion_anomaly_score,
        risk_classification=result.risk_classification,
        summary_json=json.dumps(summary_payload),
        annotated_preview_url=annotated_url,
        heatmap_preview_url=heatmap_url,
    )
    db.add(job)

    now = datetime.now(timezone.utc)
    if cam:
        cam.source_type = source_kind
        cam.source_path = display_filename
        cam.status = "analyzing"
        cam.current_count = result.peak_people_count
        cam.preview_url = annotated_url
        cam.heatmap_url = heatmap_url
        cam.updated_at = now

    if zone:
        zone.current_count = result.peak_people_count
        zone.density_pct = result.peak_density_pct
        zone.density_level = classify_density(
            result.peak_density_pct, cfg["moderate"], cfg["high"], cfg["critical"]
        )
        zone.risk_level = result.risk_classification
        zone.motion_index = round(min(1.0, result.motion_anomaly_score / 100.0), 2)
        zone.data_source = "ai_cv"
        zone.updated_at = now

        db.add(
            DensityReading(
                event_id=event_id,
                zone_id=zone.id,
                camera_id=cam.id if cam else None,
                timestamp=now,
                crowd_count=result.peak_people_count,
                density_per_sqm=result.summary.get("peak_density_per_sqm", 0.0),
                capacity_pct=result.peak_density_pct,
                density_level=zone.density_level,
                motion_score=zone.motion_index,
                source_type="ai_cv",
            )
        )

        # Persist real CV-detected patterns
        for pat in result.detected_patterns:
            db.add(
                RiskDetection(
                    event_id=event_id,
                    zone_id=zone.id,
                    camera_id=cam.id if cam else None,
                    risk_level=pat["risk_level"],
                    pattern_type=pat["pattern_type"],
                    title=pat["title"],
                    reason=pat["reason"],
                    supporting_metrics=json.dumps(
                        {
                            "peak_people_count": result.peak_people_count,
                            "avg_people_count": result.avg_people_count,
                            "peak_density_pct": result.peak_density_pct,
                            "motion_anomaly_score": result.motion_anomaly_score,
                            "engine": result.engine_name,
                        }
                    ),
                    recommended_action=pat["recommended_action"],
                    confidence=0.89,
                    detection_source="ai_cv",
                    detected_at=now,
                    is_active=True,
                )
            )

        if result.risk_classification in ("High", "Critical") or result.detected_patterns:
            top_pat = result.detected_patterns[0] if result.detected_patterns else None
            last_alert = db.query(Alert).order_by(Alert.id.desc()).first()
            code_num = 1043 if not last_alert else max(1043, 1040 + last_alert.id + 1)
            if top_pat and top_pat["risk_level"] in ("Moderate", "High", "Critical"):
                db.add(
                    Alert(
                        alert_code=f"ALT-{code_num}",
                        event_id=event_id,
                        zone_id=zone.id,
                        risk_level=top_pat["risk_level"],
                        category="AI Vision Detection",
                        title=f"{top_pat['title']} — {zone.name}",
                        description=f"CV Engine ({result.engine_name}) on {display_filename}: {top_pat['reason']}",
                        recommended_action=top_pat["recommended_action"],
                        status="active",
                        source_type="ai_cv",
                        created_at=now,
                    )
                )

    db.commit()
    db.refresh(job)

    return {
        "id": job.id,
        "event_id": job.event_id,
        "camera_id": job.camera_id,
        "zone_id": job.zone_id,
        "zone_name": zone.name if zone else "Unassigned",
        "filename": job.filename,
        "source_kind": job.source_kind,
        "engine_name": job.engine_name,
        "status": job.status,
        "total_frames": job.total_frames,
        "processed_frames": job.processed_frames,
        "avg_people_count": job.avg_people_count,
        "peak_people_count": job.peak_people_count,
        "peak_density_pct": job.peak_density_pct,
        "motion_anomaly_score": job.motion_anomaly_score,
        "risk_classification": job.risk_classification,
        "summary": summary_payload,
        "annotated_preview_url": job.annotated_preview_url,
        "heatmap_preview_url": job.heatmap_preview_url,
        "created_at": job.created_at.isoformat(),
    }


# ---------------- REPORTS ---------------- #
@router.get("/reports/summary")
def report_summary(event_id: Optional[int] = Query(default=None), days: int = Query(default=7), db: Session = Depends(get_db)):
    return build_report_summary(db, event_id=event_id, days=days)


@router.get("/reports/export/csv")
def export_csv(event_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    summary = build_report_summary(db, event_id=event_id)
    csv_bytes = generate_csv_report(summary)
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="crowdsense_safety_report.csv"'},
    )


@router.get("/reports/export/pdf")
def export_pdf(event_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    summary = build_report_summary(db, event_id=event_id)
    pdf_bytes = generate_pdf_report(summary)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="crowdsense_safety_report.pdf"'},
    )


# ---------------- SETTINGS & SIMULATION TICK ---------------- #
@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    rows = {r.key: r.value for r in db.query(AppSetting).all()}
    return {
        "moderate_threshold": int(rows.get("moderate_threshold", "60")),
        "high_threshold": int(rows.get("high_threshold", "80")),
        "critical_threshold": int(rows.get("critical_threshold", "92")),
        "simulation_enabled": rows.get("simulation_enabled", "true").lower() == "true",
        "simulation_interval_sec": int(rows.get("simulation_interval_sec", "4")),
        "ai_confidence_threshold": float(rows.get("ai_confidence_threshold", "0.45")),
        "operator_name": rows.get("operator_name", "Elena Vance"),
        "operator_role": rows.get("operator_role", "Senior Safety Director"),
        "organization": rows.get("organization", "Metropolitan Event Safety Authority"),
    }


@router.put("/settings")
def update_settings(payload: SettingsPayload, db: Session = Depends(get_db)):
    if not (payload.moderate_threshold < payload.high_threshold < payload.critical_threshold):
        raise HTTPException(
            status_code=422,
            detail="Thresholds must satisfy Moderate < High < Critical.",
        )

    mapping = {
        "moderate_threshold": str(payload.moderate_threshold),
        "high_threshold": str(payload.high_threshold),
        "critical_threshold": str(payload.critical_threshold),
        "simulation_enabled": "true" if payload.simulation_enabled else "false",
        "simulation_interval_sec": str(payload.simulation_interval_sec),
        "ai_confidence_threshold": str(payload.ai_confidence_threshold),
        "operator_name": payload.operator_name,
        "operator_role": payload.operator_role,
        "organization": payload.organization,
    }
    for k, v in mapping.items():
        row = db.query(AppSetting).filter(AppSetting.key == k).first()
        if row:
            row.value = v
        else:
            db.add(AppSetting(key=k, value=v))
    db.commit()
    return payload.model_dump()


@router.post("/simulation/tick")
def trigger_simulation_tick(db: Session = Depends(get_db)):
    return advance_simulation_tick(db)
