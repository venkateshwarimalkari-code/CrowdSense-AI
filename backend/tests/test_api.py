import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient
from main import app


def test_full_backend_flow():
    with TestClient(app) as client:
        # 1. Health
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        # 2. Overview seeded data
        ov = client.get("/api/overview")
        assert ov.status_code == 200
        data = ov.json()
        assert data["event"]["name"] == "Championship Finals 2026"
        assert data["kpis"]["total_monitored_zones"] == 6
        assert data["kpis"]["total_active_cameras"] == 6
        assert len(data["density_trend"]) >= 5

        # 3. Sample videos generated and real CV analysis works
        samples = client.get("/api/video/samples").json()
        assert len(samples) >= 2
        ev_id = data["event"]["id"]
        zone_id = data["zones"][0]["id"]

        cv_res = client.post(
            "/api/video/analyze",
            data={
                "event_id": str(ev_id),
                "zone_id": str(zone_id),
                "sample_filename": samples[0]["filename"],
            },
        )
        assert cv_res.status_code == 200, cv_res.text
        job = cv_res.json()
        assert job["processed_frames"] > 0
        assert job["peak_people_count"] >= 1
        assert job["annotated_preview_url"].startswith("/static/previews/")
        assert job["heatmap_preview_url"].startswith("/static/previews/")

        # 4. Event & Zone CRUD
        ev_create = client.post(
            "/api/events",
            json={
                "name": "Test Marathon Finish",
                "location": "City Plaza",
                "venue_type": "Public Gathering",
                "start_date": "2026-12-01",
                "end_date": "2026-12-01",
                "status": "scheduled",
                "expected_attendance": 8000,
                "description": "Integration test event",
            },
        )
        assert ev_create.status_code == 200
        new_ev_id = ev_create.json()["id"]

        z_create = client.post(
            "/api/zones",
            json={
                "event_id": new_ev_id,
                "name": "Finish Arch",
                "code": "T-1",
                "area_sqm": 300.0,
                "max_capacity": 600,
            },
        )
        assert z_create.status_code == 200

        del_ev = client.delete(f"/api/events/{new_ev_id}")
        assert del_ev.status_code == 200

        # 5. Alerts acknowledge & resolve
        alerts = client.get("/api/alerts").json()
        assert len(alerts) >= 1
        aid = alerts[0]["id"]
        assert client.post(f"/api/alerts/{aid}/acknowledge").status_code == 200
        assert client.post(f"/api/alerts/{aid}/resolve").status_code == 200

        # 6. Reports CSV and PDF
        csv_res = client.get(f"/api/reports/export/csv?event_id={ev_id}")
        assert csv_res.status_code == 200
        assert "CrowdSense AI" in csv_res.text

        pdf_res = client.get(f"/api/reports/export/pdf?event_id={ev_id}")
        assert pdf_res.status_code == 200
        assert pdf_res.content[:4] == b"%PDF"

        # 7. Analytics, Risks, Settings, Simulation Tick, Auth, and Built SPA
        assert client.get(f"/api/analytics?event_id={ev_id}").status_code == 200
        assert client.get(f"/api/risks?event_id={ev_id}").status_code == 200
        assert client.get("/api/settings").status_code == 200
        assert client.post("/api/simulation/tick").status_code == 200
        auth = client.post(
            "/api/auth/login",
            json={"email": "elena.vance@crowdsense.ai", "password": "crowdsense2026"},
        )
        assert auth.status_code == 200
        assert "token" in auth.json()

        spa = client.get("/")
        assert spa.status_code == 200
        assert "CrowdSense AI" in spa.text
