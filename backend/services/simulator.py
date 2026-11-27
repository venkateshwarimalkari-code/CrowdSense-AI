import json
import random
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from models.orm import Alert, AppSetting, Camera, DensityReading, Event, RiskDetection, Zone
from services.seed import classify_density


def get_thresholds(db: Session) -> dict:
    rows = {r.key: r.value for r in db.query(AppSetting).all()}
    return {
        "moderate": int(rows.get("moderate_threshold", "60")),
        "high": int(rows.get("high_threshold", "80")),
        "critical": int(rows.get("critical_threshold", "92")),
        "simulation_enabled": rows.get("simulation_enabled", "true").lower() == "true",
        "simulation_interval_sec": int(rows.get("simulation_interval_sec", "4")),
        "ai_confidence_threshold": float(rows.get("ai_confidence_threshold", "0.45")),
    }


def _next_alert_code(db: Session) -> str:
    last = db.query(Alert).order_by(Alert.id.desc()).first()
    next_num = 1043 if not last else max(1043, 1040 + last.id + 1)
    return f"ALT-{next_num}"


def advance_simulation_tick(db: Session) -> dict:
    """
    Advance simulated zone metrics gently for active events.
    Zones backed by recent real CV analysis retain their AI tag unless reset.
    """
    cfg = get_thresholds(db)
    if not cfg["simulation_enabled"]:
        return {"updated": False, "reason": "Simulation paused in settings"}

    active_events = db.query(Event).filter(Event.status == "active").all()
    if not active_events:
        return {"updated": False, "reason": "No active events"}

    now = datetime.now(timezone.utc)
    new_alerts = []
    updated_zones = 0

    for ev in active_events:
        zones = db.query(Zone).filter(Zone.event_id == ev.id).all()
        for zone in zones:
            if zone.data_source == "ai_cv":
                # Preserve real AI-analyzed zone values until user triggers new CV run or switches mode
                continue

            # Gentle realistic random walk bounded between 15% and 96% capacity
            delta_pct = random.uniform(-2.6, 2.9)
            if zone.density_pct > 86:
                delta_pct -= 1.4  # Natural crowd dispersion pressure
            elif zone.density_pct < 28:
                delta_pct += 1.1

            target_pct = max(14.0, min(95.0, zone.density_pct + delta_pct))
            new_count = max(12, int(round((target_pct / 100.0) * zone.max_capacity)))
            actual_pct = round((new_count / max(1, zone.max_capacity)) * 100.0, 1)
            density_level = classify_density(
                actual_pct, cfg["moderate"], cfg["high"], cfg["critical"]
            )
            motion = round(max(0.08, min(0.95, zone.motion_index + random.uniform(-0.04, 0.04))), 2)

            zone.current_count = new_count
            zone.density_pct = actual_pct
            zone.density_level = density_level
            zone.risk_level = density_level
            zone.motion_index = motion
            zone.data_source = "simulated"
            zone.updated_at = now
            updated_zones += 1

            cam = db.query(Camera).filter(Camera.zone_id == zone.id).first()
            if cam and cam.source_type == "simulated":
                cam.current_count = new_count
                cam.updated_at = now

            db.add(
                DensityReading(
                    event_id=ev.id,
                    zone_id=zone.id,
                    camera_id=cam.id if cam else None,
                    timestamp=now,
                    crowd_count=new_count,
                    density_per_sqm=round(new_count / max(1.0, zone.area_sqm), 3),
                    capacity_pct=actual_pct,
                    density_level=density_level,
                    motion_score=motion,
                    source_type="simulated",
                )
            )

            # Auto-generate alert if threshold crossed and no active alert exists for this zone
            if density_level in ("High", "Critical"):
                existing_active = (
                    db.query(Alert)
                    .filter(
                        Alert.zone_id == zone.id,
                        Alert.status.in_(["active", "acknowledged"]),
                        Alert.risk_level == density_level,
                    )
                    .first()
                )
                if not existing_active:
                    code = _next_alert_code(db)
                    alert = Alert(
                        alert_code=code,
                        event_id=ev.id,
                        zone_id=zone.id,
                        risk_level=density_level,
                        category="Crowd Density Threshold",
                        title=f"{density_level} Crowd Density Detected — {zone.name}",
                        description=f"{zone.code} ({zone.name}) has reached {actual_pct}% of configured capacity ({new_count} / {zone.max_capacity}).",
                        recommended_action=(
                            "Immediate crowd diversion and gate hold advised."
                            if density_level == "Critical"
                            else "Deploy stewards and open adjacent overflow corridors."
                        ),
                        status="active",
                        source_type="simulated",
                        created_at=now,
                    )
                    db.add(alert)
                    new_alerts.append(code)

                    db.add(
                        RiskDetection(
                            event_id=ev.id,
                            zone_id=zone.id,
                            camera_id=cam.id if cam else None,
                            risk_level=density_level,
                            pattern_type="overcrowding",
                            title=f"Threshold Breach ({actual_pct}%) — {zone.name}",
                            reason=f"Simulated crowd stream reached {new_count} occupants against capacity {zone.max_capacity}.",
                            supporting_metrics=json.dumps(
                                {
                                    "occupancy_pct": actual_pct,
                                    "people_count": new_count,
                                    "flow_velocity": motion,
                                    "capacity": zone.max_capacity,
                                }
                            ),
                            recommended_action=alert.recommended_action,
                            confidence=0.85,
                            detection_source="simulated",
                            detected_at=now,
                            is_active=True,
                        )
                    )

    db.commit()
    return {
        "updated": True,
        "updated_zones": updated_zones,
        "new_alerts": new_alerts,
        "timestamp": now.isoformat(),
    }
