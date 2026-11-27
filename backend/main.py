import asyncio
import json
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Set

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from api.routes import router as api_router
from database import Base, SessionLocal, engine
from services.seed import seed_database
from services.simulator import advance_simulation_tick, get_thresholds

BASE_DIR = Path(__file__).resolve().parent
SAMPLES_DIR = BASE_DIR / "assets" / "samples"
UPLOADS_DIR = BASE_DIR / "uploads"
PREVIEWS_DIR = UPLOADS_DIR / "previews"
PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)


class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)

    async def broadcast(self, message: dict):
        if not self.active_connections:
            return
        payload = json.dumps(message)
        stale = []
        for ws in list(self.active_connections):
            try:
                await ws.send_text(payload)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.active_connections.discard(ws)


ws_manager = ConnectionManager()


async def live_telemetry_loop():
    while True:
        interval = 5
        try:
            db = SessionLocal()
            try:
                cfg = get_thresholds(db)
                interval = max(3, min(30, cfg["simulation_interval_sec"]))
                if cfg["simulation_enabled"]:
                    result = advance_simulation_tick(db)
                    if result.get("updated"):
                        await ws_manager.broadcast({"type": "telemetry_tick", **result})
            finally:
                db.close()
        except Exception:
            pass
        await asyncio.sleep(interval)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db, SAMPLES_DIR)
    finally:
        db.close()

    task = asyncio.create_task(live_telemetry_loop())
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title="CrowdSense AI",
    description="AI-Powered Crowd Intelligence & Safety Monitoring System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=str(UPLOADS_DIR)), name="static")
app.include_router(api_router)


@app.websocket("/ws/live")
async def websocket_live(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        await websocket.send_text(json.dumps({"type": "connected", "message": "CrowdSense live telemetry active"}))
        while True:
            # Keep socket alive and respond to optional client pings
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text(json.dumps({"type": "pong"}))
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)


FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith(("api/", "static/", "ws/")):
            return {"detail": "Not found"}
        index_file = FRONTEND_DIST / "index.html"
        if index_file.exists():
            return FileResponse(str(index_file))
        return {"detail": "Frontend build not found"}
