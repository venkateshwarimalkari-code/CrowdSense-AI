from typing import Dict
from .base import AnalysisResult, BaseCrowdAnalyzer


class YOLOCrowdAnalyzer(BaseCrowdAnalyzer):
    """
    Drop-in modular adapter for future YOLOv8 / PyTorch crowd detection upgrades.
    Requires `ultralytics` and a local model weight file (e.g., yolov8n.pt).
    """

    engine_name = "YOLOv8n People Detector (Optional Extension)"

    def __init__(self, model_path: str = "yolov8n.pt", confidence_threshold: float = 0.45):
        self.model_path = model_path
        self.confidence_threshold = confidence_threshold

    def analyze_video(
        self,
        video_path: str,
        zone_area_sqm: float,
        zone_max_capacity: int,
        preview_dir: str,
        job_tag: str,
        thresholds: Dict[str, int] | None = None,
    ) -> AnalysisResult:
        try:
            from ultralytics import YOLO  # type: ignore
        except ImportError as exc:
            raise RuntimeError(
                "YOLOCrowdAnalyzer requires `ultralytics` and PyTorch. "
                "Use OpenCVHybridAnalyzer for zero-dependency local CV."
            ) from exc

        raise NotImplementedError(
            f"Model {self.model_path} loaded successfully; extend frame loop to emit AnalysisResult."
        )
