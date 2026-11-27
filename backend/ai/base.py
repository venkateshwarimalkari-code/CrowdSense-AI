from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, List


@dataclass
class FrameMetrics:
    frame_index: int
    timestamp_sec: float
    people_count: int
    hog_detections: int
    motion_magnitude: float
    directional_turbulence: float
    density_pct: float


@dataclass
class AnalysisResult:
    engine_name: str
    total_frames: int
    processed_frames: int
    avg_people_count: float
    peak_people_count: int
    peak_density_pct: float
    motion_anomaly_score: float
    risk_classification: str
    detected_patterns: List[Dict[str, Any]] = field(default_factory=list)
    frame_timeline: List[Dict[str, Any]] = field(default_factory=list)
    summary: Dict[str, Any] = field(default_factory=dict)
    annotated_preview_filename: str = ""
    heatmap_preview_filename: str = ""


class BaseCrowdAnalyzer(ABC):
    """Modular abstract interface for CrowdSense AI video & frame analyzers."""

    engine_name: str = "BaseAnalyzer"

    @abstractmethod
    def analyze_video(
        self,
        video_path: str,
        zone_area_sqm: float,
        zone_max_capacity: int,
        preview_dir: str,
        job_tag: str,
        thresholds: Dict[str, int] | None = None,
    ) -> AnalysisResult:
        """Process a video file and return crowd count, density, heatmap, and risk analysis."""
        raise NotImplementedError
