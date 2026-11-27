import csv
import io
from datetime import datetime, timezone
from typing import Optional
from fpdf import FPDF
from sqlalchemy.orm import Session

from models.orm import Alert, DensityReading, Event, RiskDetection, Zone


def build_report_summary(db: Session, event_id: Optional[int] = None, days: int = 7) -> dict:
    events = db.query(Event).order_by(Event.id.asc()).all()
    if event_id:
        target_event = db.query(Event).filter(Event.id == event_id).first()
    else:
        target_event = db.query(Event).filter(Event.status == "active").first() or (events[0] if events else None)

    if not target_event:
        return {
            "event": None,
            "total_crowd_count": 0,
            "peak_crowd_density_pct": 0.0,
            "avg_crowd_density_pct": 0.0,
            "safety_score": 100,
            "zones": [],
            "alerts_summary": {"active": 0, "acknowledged": 0, "resolved": 0, "total": 0},
            "risk_summary": {"Low": 0, "Moderate": 0, "High": 0, "Critical": 0},
            "historical_points": [],
        }

    zones = db.query(Zone).filter(Zone.event_id == target_event.id).all()
    alerts = db.query(Alert).filter(Alert.event_id == target_event.id).order_by(Alert.created_at.desc()).all()
    risks = db.query(RiskDetection).filter(RiskDetection.event_id == target_event.id).all()
    readings = (
        db.query(DensityReading)
        .filter(DensityReading.event_id == target_event.id)
        .order_by(DensityReading.timestamp.asc())
        .all()
    )

    total_count = sum(z.current_count for z in zones)
    peak_pct = max([z.density_pct for z in zones], default=0.0)
    avg_pct = round(sum(z.density_pct for z in zones) / max(1, len(zones)), 1)

    alerts_summary = {
        "active": sum(1 for a in alerts if a.status == "active"),
        "acknowledged": sum(1 for a in alerts if a.status == "acknowledged"),
        "resolved": sum(1 for a in alerts if a.status == "resolved"),
        "total": len(alerts),
    }

    risk_summary = {"Low": 0, "Moderate": 0, "High": 0, "Critical": 0}
    for z in zones:
        risk_summary[z.risk_level] = risk_summary.get(z.risk_level, 0) + 1

    # Safety performance score (100 minus weighted alert & peak load penalties)
    penalty = alerts_summary["active"] * 7 + (max(0.0, peak_pct - 75.0) * 0.5)
    safety_score = int(max(40, min(99, round(100 - penalty))))

    # Bucket historical readings by timestamp label
    buckets = {}
    for r in readings[-120:]:
        label = r.timestamp.strftime("%H:%M")
        if label not in buckets:
            buckets[label] = {"counts": [], "pcts": []}
        buckets[label]["counts"].append(r.crowd_count)
        buckets[label]["pcts"].append(r.capacity_pct)

    historical_points = [
        {
            "time": label,
            "total_crowd": sum(vals["counts"]),
            "avg_density_pct": round(sum(vals["pcts"]) / len(vals["pcts"]), 1),
        }
        for label, vals in list(buckets.items())[-14:]
    ]

    zone_rows = []
    for z in zones:
        z_readings = [r for r in readings if r.zone_id == z.id]
        peak_z_count = max([r.crowd_count for r in z_readings] + [z.current_count])
        peak_z_pct = max([r.capacity_pct for r in z_readings] + [z.density_pct])
        zone_rows.append(
            {
                "id": z.id,
                "code": z.code,
                "name": z.name,
                "area_sqm": z.area_sqm,
                "max_capacity": z.max_capacity,
                "current_count": z.current_count,
                "peak_count": peak_z_count,
                "density_pct": z.density_pct,
                "peak_density_pct": peak_z_pct,
                "density_level": z.density_level,
                "risk_level": z.risk_level,
                "data_source": z.data_source,
            }
        )

    return {
        "event": {
            "id": target_event.id,
            "name": target_event.name,
            "location": target_event.location,
            "venue_type": target_event.venue_type,
            "start_date": target_event.start_date,
            "status": target_event.status,
            "expected_attendance": target_event.expected_attendance,
        },
        "total_crowd_count": total_count,
        "peak_crowd_density_pct": peak_pct,
        "avg_crowd_density_pct": avg_pct,
        "safety_score": safety_score,
        "zones": zone_rows,
        "alerts_summary": alerts_summary,
        "risk_summary": risk_summary,
        "risk_events_count": len(risks),
        "historical_points": historical_points,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


def generate_csv_report(summary: dict) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    ev = summary.get("event") or {}
    writer.writerow(["CrowdSense AI - Crowd Intelligence & Safety Report"])
    writer.writerow(["Event", ev.get("name", "N/A"), "Location", ev.get("location", "N/A")])
    writer.writerow(["Generated At (UTC)", summary.get("generated_at", "")])
    writer.writerow(["Total Current Crowd", summary.get("total_crowd_count", 0)])
    writer.writerow(["Peak Crowd Density (%)", summary.get("peak_crowd_density_pct", 0)])
    writer.writerow(["Average Crowd Density (%)", summary.get("avg_crowd_density_pct", 0)])
    writer.writerow(["Safety Performance Score", f"{summary.get('safety_score', 0)}/100"])
    writer.writerow([])
    writer.writerow(
        [
            "Zone Code",
            "Zone Name",
            "Area (sqm)",
            "Max Capacity",
            "Current Count",
            "Peak Count",
            "Current Density (%)",
            "Peak Density (%)",
            "Risk Level",
            "Data Source",
        ]
    )
    for z in summary.get("zones", []):
        writer.writerow(
            [
                z["code"],
                z["name"],
                z["area_sqm"],
                z["max_capacity"],
                z["current_count"],
                z["peak_count"],
                z["density_pct"],
                z["peak_density_pct"],
                z["risk_level"],
                z["data_source"],
            ]
        )
    return buf.getvalue().encode("utf-8")


def generate_pdf_report(summary: dict) -> bytes:
    ev = summary.get("event") or {}
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Minimalist header
    pdf.set_font("Helvetica", "B", 18)
    pdf.set_text_color(34, 34, 32)
    pdf.cell(0, 10, "CrowdSense AI - Safety & Analytics Report", ln=True)

    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(105, 104, 98)
    pdf.cell(
        0,
        6,
        f"Event: {ev.get('name', 'N/A')}  |  Venue: {ev.get('location', 'N/A')}  |  Date: {ev.get('start_date', 'N/A')}",
        ln=True,
    )
    pdf.ln(4)

    # Summary KPI strip
    pdf.set_fill_color(246, 245, 240)
    pdf.set_draw_color(225, 222, 214)
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(34, 34, 32)
    pdf.cell(0, 8, "Executive Telemetry Summary", ln=True, fill=True, border=1)
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(95, 8, f"Current Monitored Crowd: {summary.get('total_crowd_count', 0):,}", border=1)
    pdf.cell(95, 8, f"Safety Performance Score: {summary.get('safety_score', 0)} / 100", border=1, ln=True)
    pdf.cell(95, 8, f"Peak Zone Density: {summary.get('peak_crowd_density_pct', 0)}%", border=1)
    pdf.cell(95, 8, f"Average Venue Density: {summary.get('avg_crowd_density_pct', 0)}%", border=1, ln=True)

    alerts = summary.get("alerts_summary", {})
    pdf.cell(
        0,
        8,
        f"Alerts - Active: {alerts.get('active', 0)}   Acknowledged: {alerts.get('acknowledged', 0)}   Resolved: {alerts.get('resolved', 0)}",
        border=1,
        ln=True,
    )
    pdf.ln(6)

    # Zone breakdown table
    pdf.set_font("Helvetica", "B", 11)
    pdf.cell(0, 8, "Zone-Wise Occupancy & Risk Breakdown", ln=True)

    pdf.set_font("Helvetica", "B", 9)
    pdf.set_fill_color(238, 236, 230)
    headers = [("Code", 18), ("Zone Name", 56), ("Cap", 20), ("Current", 22), ("Peak", 20), ("Density", 22), ("Risk", 32)]
    for title, w in headers:
        pdf.cell(w, 7, title, border=1, fill=True)
    pdf.ln()

    pdf.set_font("Helvetica", "", 9)
    for z in summary.get("zones", []):
        pdf.cell(18, 7, str(z["code"]), border=1)
        pdf.cell(56, 7, str(z["name"])[:28], border=1)
        pdf.cell(20, 7, str(z["max_capacity"]), border=1)
        pdf.cell(22, 7, str(z["current_count"]), border=1)
        pdf.cell(20, 7, str(z["peak_count"]), border=1)
        pdf.cell(22, 7, f"{z['density_pct']}%", border=1)
        pdf.cell(32, 7, f"{z['risk_level']} ({z['data_source']})", border=1)
        pdf.ln()

    return bytes(pdf.output())
