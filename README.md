# CrowdSense AI — AI-Powered Crowd Intelligence & Safety Monitoring System

CrowdSense AI is a full-stack, minimalist SaaS web application for intelligent crowd monitoring, real-time density estimation, abnormal movement detection, and proactive public safety management at stadiums, music festivals, public gatherings, exhibitions, and religious events.

---

## Project Overview

Large-scale public events face severe operational hazards when crowd density climbs silently toward bottlenecks or sudden directional surges occur. **CrowdSense AI** pairs a calm, Apple-inspired minimalist enterprise interface with a FastAPI + SQLite backend, WebSocket live telemetry, and an OpenCV computer-vision pipeline so safety directors can monitor zone capacities, analyze uploaded or sample CCTV footage, detect movement anomalies early, and export audit-ready reports.

---

## Problem Statement

Traditional CCTV monitoring relies on visually fatiguing, dark control-room grids and passive human observation. Operators often notice overcrowding or counter-flow bottlenecks only after congestion has already escalated into a safety hazard. Event organizers need an intuitive, uncluttered, data-driven system that:
1. Surfaces crowd density and capacity utilization clearly across every venue zone.
2. Distinguishes genuine computer-vision detections from simulated demonstration streams.
3. Automatically classifies crowd risks and triggers actionable alerts before critical thresholds are breached.

---

## Project Objectives

- **Early Overcrowding Prevention**: Continuously track zone occupancy against configurable capacities and floor areas ($\text{persons}/\text{m}^2$).
- **Computer-Vision Video Analysis**: Detect people, estimate crowd counts, generate spatial density heatmaps, and compute optical-flow motion anomalies on uploaded or sample video feeds.
- **Abnormal Movement & Risk Detection**: Classify activity into `Low`, `Moderate`, `High`, and `Critical` tiers with supporting metrics and recommended steward actions.
- **Minimalist Executive UX**: Deliver visual clarity with an off-white/ivory palette, muted sage & teal accents, generous whitespace, and warning colors reserved strictly for genuine safety risks.

---

## Key Features

- **Overview Dashboard**: 6 live KPI cards, interactive Crowd Density Trend chart, interactive Monitored Venue Floorplan map, Zone Distribution bars, Risk Distribution breakdown, Event Summary, and Recent Alerts.
- **Live Monitoring & AI Video Analyzer**: Multi-camera grid with clear `AI Vision` vs `Simulated Demo` badges, local video upload (`.mp4`, `.avi`, `.mov`), one-click built-in sample footage analysis, bounding-box/optical-flow frame previews, spatial density heatmaps, and add-camera controls.
- **Crowd Analytics**: Zone density heat matrix, historical occupancy trajectories, persons-per-$\text{m}^2$ metrics, and live editing of zone area and maximum capacity.
- **Risk Detection**: Automated pattern detection (`sudden_surge`, `bottleneck`, `unusual_movement`, `rapid_accumulation`, `overcrowding`) with confidence scores, supporting metrics, and recommended actions.
- **Alerts & Notifications**: Automated threshold alerts with Alert IDs, severity & date filters, Acknowledge and Resolve workflows, and top-bar notification popover.
- **Event & Zone Management**: Full CRUD for events and monitoring zones, plus active event switching across all pages.
- **Reports & Insights**: Safety Performance Score, peak density tables, date window filters, and one-click **CSV** and **PDF** report downloads.
- **Settings & Operator Session**: Configurable Moderate/High/Critical thresholds, OpenCV confidence slider, simulation interval toggle, and operator account verification.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, Custom SVG Data Visualizations |
| **Backend** | Python 3.11, FastAPI, Uvicorn (ASGI + WebSockets), Pydantic v2 |
| **Database** | SQLite with SQLAlchemy 2.0 ORM |
| **AI & Computer Vision** | OpenCV (`HOGDescriptor` People Detector, `MOG2` Background Subtractor, `Farneback` Dense Optical Flow), NumPy |
| **Reporting** | `fpdf2` (PDF generation), Python `csv` module (CSV export) |
| **Testing** | `pytest`, FastAPI `TestClient` (`httpx`) |

---

## System Architecture

```text
+-------------------------------------------------------------------+
|                React + TypeScript Minimalist SPA                  |
|  Overview · Live Monitoring · Analytics · Risks · Alerts · Events |
+-----------------------------+-------------------------------------+
                              | REST API (/api/*) & WebSocket (/ws/live)
+-----------------------------v-------------------------------------+
|                    FastAPI Application Server                     |
|  - Routes & Auth (/api/auth/login, /api/overview, /api/alerts...) |
|  - WebSocket Telemetry Loop (background simulation ticks)         |
|  - Static File Serving (/static/previews & built frontend/dist)   |
+-------------+-------------------------------+---------------------+
              |                               |
+-------------v-------------+   +-------------v---------------------+
|  Modular AI / CV Engine   |   |    Persistence & Reporting        |
|  - BaseCrowdAnalyzer      |   |    - SQLite (crowdsense.db)       |
|  - OpenCVHybridAnalyzer   |   |    - fpdf2 PDF & CSV Exporter     |
|  - YOLOCrowdAnalyzer stub |   |    - Seeded Demo Events & Zones   |
+---------------------------+   +-----------------------------------+
```

---

## Folder Structure

```text
ai crowd/
├── backend/
│   ├── ai/
│   │   ├── __init__.py
│   │   ├── base.py               # BaseCrowdAnalyzer abstract interface & dataclasses
│   │   ├── cv_analyzer.py        # OpenCV HOG + MOG2 + Farneback Optical Flow engine
│   │   ├── sample_generator.py   # Generates realistic local sample MP4 videos
│   │   └── yolo_adapter.py       # Modular YOLOv8 upgrade stub
│   ├── api/
│   │   ├── __init__.py
│   │   └── routes.py             # REST API endpoints (overview, CV, CRUD, reports)
│   ├── assets/samples/           # Auto-generated MP4 demonstration clips
│   ├── models/
│   │   ├── __init__.py
│   │   ├── orm.py                # SQLAlchemy tables
│   │   └── schemas.py            # Pydantic request/response schemas
│   ├── services/
│   │   ├── __init__.py
│   │   ├── reports_service.py    # Summary metrics, CSV, and PDF report generator
│   │   ├── seed.py               # Initial realistic events, zones, cameras, alerts
│   │   └── simulator.py          # Configurable background crowd simulation loop
│   ├── tests/
│   │   └── test_api.py           # End-to-end API + OpenCV integration tests
│   ├── uploads/                  # Uploaded videos & generated CV preview/heatmap JPEGs
│   ├── database.py               # SQLite engine & session factory
│   ├── main.py                   # FastAPI entrypoint, WebSocket manager, SPA hosting
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.ts         # Typed API client
│   │   ├── components/           # Sidebar, TopBar, Charts, UI primitives
│   │   ├── pages/                # 8 application modules
│   │   ├── types/index.ts        # Shared TypeScript interfaces
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── screenshots/                  # Project UI screenshots
└── README.md
```

---

## Installation Instructions

### 1. Backend Setup (Python 3.11+)

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

*(Note: On Windows environments with strict DLL application-control policies, install pure-Python SQLAlchemy if needed: `pip install "sqlalchemy==2.0.40" --no-binary sqlalchemy`.)*

### 2. Frontend Setup (Node.js 20+)

```powershell
cd frontend
npm install
npm run build
cd ..
```

---

## How to Run the Application

### Option A: Single-Server Mode (Recommended for Local Demo)

Because `backend/main.py` serves the built `frontend/dist` bundle automatically alongside the API and WebSocket endpoints, you can run everything with one command:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Then open **http://127.0.0.1:8000** in your browser.

### Option B: Dual Development Mode (Hot Reload)

Terminal 1 (Backend):
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

Terminal 2 (Frontend Vite Dev Server):
```powershell
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser (Vite proxies `/api`, `/static`, and `/ws` to `127.0.0.1:8000`).

---

## How to Upload and Analyze Videos

1. Open **Live Monitoring** from the left sidebar.
2. In the **AI Video Analysis & Demonstration Engine** panel, select the **Target Zone** and **Bind to Camera**.
3. Click the upload area to select a local `.mp4`, `.avi`, or `.mov` crowd video, then click **Analyze Uploaded Video**.
4. Or click one of the built-in sample clips (`stadium_gate_a.mp4` or `main_plaza_b.mp4`) to run real OpenCV analysis immediately without an external file.
5. Inspect the generated **People Detections & Optical Flow** preview, **Spatial Crowd Density Heatmap**, frame-by-frame people timeline, and updated zone risk status.

---

## How to Use Demonstration Mode

- Upon startup, CrowdSense AI automatically seeds 3 realistic events (`Championship Finals 2026`, `Horizon Sound & Arts Festival`, `Global Civic & Mobility Expo`), 6 monitored zones for the active stadium event, 6 cameras, historical density readings, risk detections, and active/resolved alerts.
- Zones running in demonstration mode are explicitly labeled **`Simulated Demo`**.
- Zones updated via real video analysis switch to **`AI Vision`** and lock their CV-measured counts until you click **Return to Demo** on the camera card.
- You can pause, resume, or adjust the simulation tick interval under **Settings**.

---

## AI Implementation Details

The computer-vision pipeline in `backend/ai/cv_analyzer.py` (`OpenCVHybridAnalyzer`) executes real frame-by-frame analysis locally:
- **People Detection**: Uses OpenCV's `HOGDescriptor` with the default pedestrian Linear SVM detector and Non-Maximum Suppression (`NMSBoxes`), combined with `MOG2` adaptive background subtraction and morphological contour clustering for partially occluded groups.
- **Crowd Density Estimation**: Computes spatial occupancy percentage against the target zone's configured `max_capacity` and physical density ($\text{persons}/\text{m}^2$).
- **Movement & Anomaly Analysis**: Runs `cv2.calcOpticalFlowFarneback` across consecutive frames to measure mean/peak pixel velocity and circular angular variance (directional turbulence), classifying surges, bottlenecks, counter-flow turbulence, and overcrowding.
- **Density Heatmap Generation**: Accumulates detection centroids and active foreground energy onto a 2D map, applies Gaussian smoothing, and renders a translucent heatmap overlay.
- **Data Transparency**: Simulated predictions are always tagged `simulated`; only outputs from `OpenCVHybridAnalyzer` carry `ai_cv` / `uploaded_video` / `sample_video` provenance.

---

## Project Screenshots

### Overview Dashboard
Real-time crowd telemetry, 6 operational KPI cards, crowd density trend chart, and interactive monitored venue map.

![CrowdSense AI Overview Dashboard](screenshots/Screenshot%202026-11-27%20225229.png)

### Live Monitoring & AI Video Analysis
OpenCV HOG + MOG2 people detection, Farneback optical flow vectors, spatial crowd density heatmap, and frame-by-frame people count timeline.

![Live Monitoring and AI Video Analysis](screenshots/Screenshot%202026-11-27%20224814.png)

### Crowd Analytics
Live zone density heat matrix with persons/m² metrics, capacity utilization tracking, and per-zone historical occupancy trajectories.

![Crowd Analytics Matrix and Zone Trends](screenshots/Screenshot%202026-11-27%20224858.png)

### Risk Detection
Tiered risk classifications (Low to Critical), abnormal movement detections, confidence scores, supporting metrics, and recommended steward actions.

![Abnormal Movement and Risk Detection](screenshots/Screenshot%202026-11-27%20224938.png)

### Alerts & Notifications
Automated threshold warnings with severity/status/date filtering and one-click Acknowledge and Resolve operator workflows.

![Safety Alerts and Notifications Workflow](screenshots/Screenshot%202026-11-27%20225030.png)

### Event & Zone Management
Multi-event lifecycle cards (Active, Scheduled, Completed), event context switching, and configurable monitoring zone capacities.

![Event and Monitoring Zone Management](screenshots/Screenshot%202026-11-27%20225107.png)

### Reports & Insights
Safety Performance Score, peak crowd density, historical monitoring trend, risk distribution summary, and downloadable CSV / PDF safety reports.

![Reports and Historical Insights](screenshots/Screenshot%202026-11-27%20225151.png)

---

## Future Enhancements

- **Deep-Learning Detector Upgrade**: Activate `backend/ai/yolo_adapter.py` with `ultralytics` YOLOv8 or RT-DETR weights for dense aerial/high-angle crowd head counting (CSRNet / P2PNet).
- **Live RTSP Stream Ingestion**: Add background FFmpeg/OpenCV RTSP worker pools for continuous hardware IP camera streams.
- **Role-Based Multi-Tenant Auth**: Expand the operator session endpoint with OAuth2/SSO and multi-venue permission scopes.
