import hashlib
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from sqlalchemy.orm import Session

from ai.sample_generator import ensure_sample_videos
from models.orm import (
    Alert,
    AppSetting,
    Camera,
    DensityReading,
    Event,
    RiskDetection,
    User,
    Zone,
)


def hash_password(password: str) -> str:
    return hashlib.sha256(f"crowdsense_salt::{password}".encode("utf-8")).hexdigest()


def classify_density(pct: float, moderate: int = 60, high: int = 80, critical: int = 92) -> str:
    if pct >= critical:
        return "Critical"
    if pct >= high:
        return "High"
    if pct >= moderate:
        return "Moderate"
    return "Low"


def seed_database(db: Session, samples_dir: Path) -> None:
    """Populate initial realistic events, zones, cameras, readings, alerts, and settings."""
    ensure_sample_videos(samples_dir)

    default_settings = {
        "moderate_threshold": "60",
        "high_threshold": "80",
        "critical_threshold": "92",
        "simulation_enabled": "true",
        "simulation_interval_sec": "4",
        "ai_confidence_threshold": "0.45",
        "operator_name": "Elena Vance",
        "operator_role": "Senior Safety Director",
        "organization": "Metropolitan Event Safety Authority",
    }
    for k, v in default_settings.items():
        if not db.query(AppSetting).filter(AppSetting.key == k).first():
            db.add(AppSetting(key=k, value=v))

    if not db.query(User).first():
        db.add(
            User(
                email="elena.vance@crowdsense.ai",
                full_name="Elena Vance",
                role="Senior Safety Director",
                password_hash=hash_password("crowdsense2026"),
            )
        )

    if db.query(Event).first():
        db.commit()
        return

    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")

    ev1 = Event(
        name="Championship Finals 2026",
        location="National Olympic Arena",
        venue_type="Stadium",
        start_date=today,
        end_date=today,
        status="active",
        expected_attendance=42000,
        description="High-attendance regional stadium championship with 6 monitored concourse, gate, and seating zones.",
    )
    ev2 = Event(
        name="Horizon Sound & Arts Festival",
        location="Harborfront Cultural Park",
        venue_type="Music Festival",
        start_date=(now + timedelta(days=5)).strftime("%Y-%m-%d"),
        end_date=(now + timedelta(days=7)).strftime("%Y-%m-%d"),
        status="scheduled",
        expected_attendance=28500,
        description="Multi-stage outdoor music festival requiring entry gate and stage-front bottleneck telemetry.",
    )
    ev3 = Event(
        name="Global Civic & Mobility Expo",
        location="Grand Pavilion Hall",
        venue_type="Exhibition & Conference",
        start_date=(now - timedelta(days=6)).strftime("%Y-%m-%d"),
        end_date=(now - timedelta(days=4)).strftime("%Y-%m-%d"),
        status="completed",
        expected_attendance=14000,
        description="Three-day civic innovation exhibition with post-event crowd safety audit completed.",
    )
    db.add_all([ev1, ev2, ev3])
    db.flush()

    ev1_zones_spec = [
        ("North Gate Turnstiles", "Z-A", 480.0, 950, 792, 0.42, 8.0, 8.0, 26.0, 36.0),
        ("Main Concourse Plaza", "Z-B", 1200.0, 2400, 1548, 0.34, 37.0, 8.0, 28.0, 36.0),
        ("East Tier Seating Bowl", "Z-C", 1600.0, 3200, 1410, 0.21, 68.0, 8.0, 24.0, 36.0),
        ("South Metro Corridor", "Z-D", 620.0, 1100, 576, 0.28, 8.0, 52.0, 26.0, 38.0),
        ("West Pavilion Food Court", "Z-E", 740.0, 1300, 918, 0.37, 37.0, 52.0, 28.0, 38.0),
        ("VIP & Media Tunnel", "Z-F", 350.0, 480, 168, 0.16, 68.0, 52.0, 24.0, 38.0),
    ]

    ev1_zones = []
    for name, code, area, cap, count, motion, mx, my, mw, mh in ev1_zones_spec:
        pct = round((count / cap) * 100.0, 1)
        level = classify_density(pct)
        z = Zone(
            event_id=ev1.id,
            name=name,
            code=code,
            area_sqm=area,
            max_capacity=cap,
            current_count=count,
            density_pct=pct,
            density_level=level,
            risk_level=level,
            motion_index=motion,
            data_source="simulated",
            map_x=mx,
            map_y=my,
            map_w=mw,
            map_h=mh,
        )
        db.add(z)
        ev1_zones.append(z)

    # Secondary event zones
    ev2_zones_spec = [
        ("Main Stage Meadow", "F-1", 2200.0, 4500, 980, 0.20, 10.0, 12.0, 38.0, 38.0),
        ("West Entry Gates", "F-2", 650.0, 1200, 310, 0.18, 52.0, 12.0, 38.0, 38.0),
        ("Acoustic Tent Plaza", "F-3", 900.0, 1800, 420, 0.15, 10.0, 55.0, 38.0, 35.0),
        ("Shuttle Drop-off Bay", "F-4", 750.0, 1400, 240, 0.14, 52.0, 55.0, 38.0, 35.0),
    ]
    for name, code, area, cap, count, motion, mx, my, mw, mh in ev2_zones_spec:
        pct = round((count / cap) * 100.0, 1)
        level = classify_density(pct)
        db.add(
            Zone(
                event_id=ev2.id,
                name=name,
                code=code,
                area_sqm=area,
                max_capacity=cap,
                current_count=count,
                density_pct=pct,
                density_level=level,
                risk_level=level,
                motion_index=motion,
                data_source="simulated",
                map_x=mx,
                map_y=my,
                map_w=mw,
                map_h=mh,
            )
        )

    ev3_zones_spec = [
        ("Keynote Atrium", "E-1", 1100.0, 2000, 640, 0.12, 10.0, 15.0, 38.0, 70.0),
        ("Exhibition Hall B", "E-2", 1800.0, 3200, 1120, 0.14, 52.0, 15.0, 38.0, 70.0),
    ]
    for name, code, area, cap, count, motion, mx, my, mw, mh in ev3_zones_spec:
        pct = round((count / cap) * 100.0, 1)
        level = classify_density(pct)
        db.add(
            Zone(
                event_id=ev3.id,
                name=name,
                code=code,
                area_sqm=area,
                max_capacity=cap,
                current_count=count,
                density_pct=pct,
                density_level=level,
                risk_level=level,
                motion_index=motion,
                data_source="simulated",
                map_x=mx,
                map_y=my,
                map_w=mw,
                map_h=mh,
            )
        )

    db.flush()

    # Seed cameras for Event 1
    cam_specs = [
        ("North Gate Overview", "CAM-01", ev1_zones[0].id, "Turnstile Bank 1-8", "online", "simulated", ""),
        ("Concourse Central Dome", "CAM-02", ev1_zones[1].id, "Central Fountain Axis", "online", "simulated", ""),
        ("East Bowl Walkway", "CAM-03", ev1_zones[2].id, "Section 112 Upper Ramp", "online", "simulated", ""),
        ("South Metro Escalator", "CAM-04", ev1_zones[3].id, "Transit Underpass Exit", "online", "simulated", ""),
        ("West Pavilion Terrace", "CAM-05", ev1_zones[4].id, "Vendor Queue Corridor", "online", "simulated", ""),
        ("VIP Tunnel Portal", "CAM-06", ev1_zones[5].id, "Media Check-in Gate", "online", "simulated", ""),
    ]
    cameras = []
    for name, code, zid, loc, status, stype, spath in cam_specs:
        zone = next(z for z in ev1_zones if z.id == zid)
        c = Camera(
            event_id=ev1.id,
            zone_id=zid,
            name=name,
            code=code,
            location_label=loc,
            status=status,
            source_type=stype,
            source_path=spath,
            current_count=zone.current_count,
            fps=24.0,
            resolution="1920x1080",
        )
        db.add(c)
        cameras.append(c)
    db.flush()

    # Seed 12 historical readings per zone over the past 3 hours (every 15 mins)
    trend_multipliers = [0.58, 0.63, 0.69, 0.72, 0.78, 0.81, 0.85, 0.88, 0.91, 0.95, 0.98, 1.0]
    for step_idx, mult in enumerate(trend_multipliers):
        ts = now - timedelta(minutes=(len(trend_multipliers) - 1 - step_idx) * 15)
        for idx, z in enumerate(ev1_zones):
            wave = 1.0 + (0.04 if (step_idx + idx) % 2 == 0 else -0.03)
            cnt = max(20, int(z.current_count * mult * wave))
            pct = round((cnt / z.max_capacity) * 100.0, 1)
            db.add(
                DensityReading(
                    event_id=ev1.id,
                    zone_id=z.id,
                    camera_id=cameras[idx].id,
                    timestamp=ts,
                    crowd_count=cnt,
                    density_per_sqm=round(cnt / z.area_sqm, 3),
                    capacity_pct=pct,
                    density_level=classify_density(pct),
                    motion_score=round(z.motion_index * mult, 3),
                    source_type="simulated",
                )
            )

    # Seed Risk Detections
    db.add_all(
        [
            RiskDetection(
                event_id=ev1.id,
                zone_id=ev1_zones[0].id,
                camera_id=cameras[0].id,
                risk_level="High",
                pattern_type="bottleneck",
                title="Turnstile Queue Compression in North Gate",
                reason="Simulated telemetry indicates sustained occupancy at 83.4% with reduced gate throughput velocity.",
                supporting_metrics=json.dumps(
                    {
                        "occupancy_pct": 83.4,
                        "people_count": 792,
                        "flow_velocity": 0.42,
                        "capacity": 950,
                    }
                ),
                recommended_action="Open auxiliary turnstile lanes 9-12 and redirect arriving fans via Concourse East.",
                confidence=0.87,
                detection_source="simulated",
                detected_at=now - timedelta(minutes=8),
                is_active=True,
            ),
            RiskDetection(
                event_id=ev1.id,
                zone_id=ev1_zones[4].id,
                camera_id=cameras[4].id,
                risk_level="Moderate",
                pattern_type="rapid_accumulation",
                title="Pre-Match Accumulation at West Pavilion",
                reason="Simulated arrival rate increased by 18% over the past 20 minutes near vendor queues.",
                supporting_metrics=json.dumps(
                    {
                        "occupancy_pct": 70.6,
                        "people_count": 918,
                        "flow_velocity": 0.37,
                        "capacity": 1300,
                    }
                ),
                recommended_action="Assign two perimeter stewards to maintain clear pedestrian fire lanes.",
                confidence=0.81,
                detection_source="simulated",
                detected_at=now - timedelta(minutes=19),
                is_active=True,
            ),
            RiskDetection(
                event_id=ev1.id,
                zone_id=ev1_zones[1].id,
                camera_id=cameras[1].id,
                risk_level="Moderate",
                pattern_type="unusual_movement",
                title="Cross-Traffic Convergence in Main Plaza",
                reason="Simulated flow vectors show intersecting streams between metro escalators and north concourse.",
                supporting_metrics=json.dumps(
                    {
                        "occupancy_pct": 64.5,
                        "people_count": 1548,
                        "flow_velocity": 0.34,
                        "capacity": 2400,
                    }
                ),
                recommended_action="Activate directional signage along Central Fountain axis.",
                confidence=0.79,
                detection_source="simulated",
                detected_at=now - timedelta(minutes=34),
                is_active=True,
            ),
        ]
    )

    # Seed Alerts
    db.add_all(
        [
            Alert(
                alert_code="ALT-1042",
                event_id=ev1.id,
                zone_id=ev1_zones[0].id,
                risk_level="High",
                category="Crowd Density Threshold",
                title="High Crowd Density Detected — North Gate Turnstiles",
                description="Zone Z-A has reached 83.4% of its configured capacity (792 / 950). Immediate monitoring is recommended.",
                recommended_action="Open auxiliary turnstiles 9-12 and deploy two stewards to pace inbound arrival.",
                status="active",
                source_type="simulated",
                created_at=now - timedelta(minutes=7),
            ),
            Alert(
                alert_code="ALT-1041",
                event_id=ev1.id,
                zone_id=ev1_zones[4].id,
                risk_level="Moderate",
                category="Rapid Accumulation",
                title="Rising Occupancy — West Pavilion Food Court",
                description="Zone Z-E occupancy crossed 70.6% with steady pre-event queue growth.",
                recommended_action="Maintain unobstructed central walkway and monitor queue spillover.",
                status="active",
                source_type="simulated",
                created_at=now - timedelta(minutes=18),
            ),
            Alert(
                alert_code="ALT-1040",
                event_id=ev1.id,
                zone_id=ev1_zones[1].id,
                risk_level="Moderate",
                category="Movement Pattern",
                title="Intersecting Pedestrian Streams — Main Concourse",
                description="Moderate directional convergence observed near Central Fountain Plaza.",
                recommended_action="Keep temporary stanchions aligned for two-way lane separation.",
                status="acknowledged",
                source_type="simulated",
                created_at=now - timedelta(minutes=38),
                acknowledged_at=now - timedelta(minutes=30),
                acknowledged_by="Elena Vance",
            ),
            Alert(
                alert_code="ALT-1039",
                event_id=ev1.id,
                zone_id=ev1_zones[3].id,
                risk_level="High",
                category="Transit Arrival Surge",
                title="Metro Express Surge Cleared — South Corridor",
                description="Temporary occupancy spike (82%) following express train arrival has normalized to 52%.",
                recommended_action="No further intervention required; continue standard corridor monitoring.",
                status="resolved",
                source_type="simulated",
                created_at=now - timedelta(minutes=95),
                acknowledged_at=now - timedelta(minutes=90),
                resolved_at=now - timedelta(minutes=72),
                acknowledged_by="Marcus Reed",
            ),
        ]
    )

    db.commit()
