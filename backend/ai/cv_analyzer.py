from pathlib import Path
from typing import Any, Dict, List, Tuple
import cv2
import numpy as np

from .base import AnalysisResult, BaseCrowdAnalyzer


class OpenCVHybridAnalyzer(BaseCrowdAnalyzer):
    """
    Real local computer-vision crowd analyzer combining:
      1. OpenCV HOG + Linear SVM People Detector with Non-Maximum Suppression
      2. MOG2 Adaptive Background Subtractor for dense foreground cluster estimation
      3. Farneback Dense Optical Flow for velocity, surge, and turbulence detection
      4. Spatial Gaussian density heatmap & annotated preview generation
    """

    engine_name = "OpenCV HOG + MOG2 + Farneback Optical Flow"

    def __init__(self, confidence_threshold: float = 0.45):
        self.confidence_threshold = confidence_threshold
        hog_cls = getattr(cv2, "HOGDescriptor", None)
        if hog_cls is not None:
            self.hog = hog_cls()
            self.hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
        else:
            self.hog = None

    def _detect_people_hog(self, frame: np.ndarray) -> List[Tuple[int, int, int, int, float]]:
        if self.hog is None:
            return []
        boxes, weights = self.hog.detectMultiScale(
            frame,
            winStride=(8, 8),
            padding=(8, 8),
            scale=1.05,
        )
        if len(boxes) == 0:
            return []

        rects = []
        scores = []
        for (x, y, w, h), weight in zip(boxes, weights):
            score = float(weight[0]) if hasattr(weight, "__len__") else float(weight)
            if score >= self.confidence_threshold * 0.65:
                rects.append([int(x), int(y), int(w), int(h)])
                scores.append(score)

        if not rects:
            return []

        indices = cv2.dnn.NMSBoxes(rects, scores, score_threshold=0.25, nms_threshold=0.45)
        kept = []
        if len(indices) > 0:
            for idx in np.array(indices).flatten():
                x, y, w, h = rects[idx]
                kept.append((x, y, w, h, scores[idx]))
        return kept

    def _classify_density(self, pct: float, thresholds: Dict[str, int]) -> str:
        if pct >= thresholds["critical"]:
            return "Critical"
        if pct >= thresholds["high"]:
            return "High"
        if pct >= thresholds["moderate"]:
            return "Moderate"
        return "Low"

    def analyze_video(
        self,
        video_path: str,
        zone_area_sqm: float,
        zone_max_capacity: int,
        preview_dir: str,
        job_tag: str,
        thresholds: Dict[str, int] | None = None,
    ) -> AnalysisResult:
        thresholds = thresholds or {"moderate": 60, "high": 80, "critical": 92}
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Unable to open video file: {video_path}")

        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 24.0)
        if fps <= 0:
            fps = 24.0

        # Sample evenly up to 24 frames so analysis completes swiftly & accurately
        max_samples = 24
        if total_frames > max_samples:
            sample_indices = set(np.linspace(0, total_frames - 1, max_samples, dtype=int).tolist())
        else:
            sample_indices = set(range(max(total_frames, 1)))

        bg_sub = cv2.createBackgroundSubtractorMOG2(history=30, varThreshold=28, detectShadows=False)
        heatmap_accum = None
        prev_gray = None

        frame_timeline: List[Dict[str, Any]] = []
        peak_frame = None
        peak_boxes: List[Tuple[int, int, int, int, float]] = []
        peak_count = -1
        peak_motion = 0.0
        peak_flow_sample: np.ndarray | None = None

        frame_idx = 0
        processed_count = 0
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            # Resize consistently for predictable speed & detector scale
            target_w = 640
            h0, w0 = frame.shape[:2]
            if w0 != target_w and w0 > 0:
                target_h = int(h0 * (target_w / w0))
                frame_resized = cv2.resize(frame, (target_w, target_h))
            else:
                frame_resized = frame

            fg_mask = bg_sub.apply(frame_resized)
            gray = cv2.cvtColor(frame_resized, cv2.COLOR_BGR2GRAY)

            if heatmap_accum is None:
                heatmap_accum = np.zeros((frame_resized.shape[0], frame_resized.shape[1]), dtype=np.float32)

            if frame_idx in sample_indices or total_frames == 0:
                processed_count += 1
                hog_boxes = self._detect_people_hog(frame_resized)

                # Foreground blob estimation for dense groups / partial occlusion
                kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
                clean_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_OPEN, kernel)
                clean_mask = cv2.dilate(clean_mask, kernel, iterations=1)
                contours, _ = cv2.findContours(clean_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                fg_person_est = 0
                for cnt in contours:
                    area = cv2.contourArea(cnt)
                    if area >= 220:
                        fg_person_est += max(1, int(round(area / 950.0)))

                # Combine HOG detections with foreground cluster estimation
                hog_count = len(hog_boxes)
                if frame_idx < 3:
                    # Background subtractor still warming up
                    est_count = max(hog_count, int(fg_person_est * 0.7))
                else:
                    est_count = max(hog_count, int(round(0.45 * hog_count + 0.75 * fg_person_est)))

                # Optical flow motion & directional turbulence
                mean_mag = 0.0
                turbulence = 0.0
                flow = None
                if prev_gray is not None:
                    flow = cv2.calcOpticalFlowFarneback(
                        prev_gray, gray, None, 0.5, 3, 15, 3, 5, 1.2, 0
                    )
                    mag, ang = cv2.cartToPolar(flow[..., 0], flow[..., 1])
                    active = mag > 0.6
                    if np.any(active):
                        mean_mag = float(np.mean(mag[active]))
                        # Circular variance of flow angles measures counter-flow/turbulence
                        angles_active = ang[active]
                        r_vec = np.hypot(np.mean(np.cos(angles_active)), np.mean(np.sin(angles_active)))
                        turbulence = float(np.clip(1.0 - r_vec, 0.0, 1.0))

                # Accumulate spatial density heatmap from HOG boxes + active foreground
                for (bx, by, bw, bh, _) in hog_boxes:
                    cx = int(np.clip(bx + bw // 2, 0, heatmap_accum.shape[1] - 1))
                    cy = int(np.clip(by + bh // 2, 0, heatmap_accum.shape[0] - 1))
                    cv2.circle(heatmap_accum, (cx, cy), max(18, bw // 2), 1.0, -1)
                heatmap_accum += (clean_mask.astype(np.float32) / 255.0) * 0.35

                density_pct = round(min(150.0, (est_count / max(1, zone_max_capacity)) * 100.0), 1)
                frame_timeline.append(
                    {
                        "frame_index": frame_idx,
                        "timestamp_sec": round(frame_idx / fps, 2),
                        "people_count": est_count,
                        "hog_detections": hog_count,
                        "foreground_estimate": fg_person_est,
                        "motion_magnitude": round(mean_mag, 3),
                        "directional_turbulence": round(turbulence, 3),
                        "density_pct": density_pct,
                    }
                )

                if est_count > peak_count:
                    peak_count = est_count
                    peak_frame = frame_resized.copy()
                    peak_boxes = hog_boxes
                    peak_flow_sample = flow
                peak_motion = max(peak_motion, mean_mag)

            prev_gray = gray
            frame_idx += 1

        cap.release()

        if not frame_timeline:
            raise ValueError("Video contained no readable frames.")

        counts = [f["people_count"] for f in frame_timeline]
        motions = [f["motion_magnitude"] for f in frame_timeline]
        turbulences = [f["directional_turbulence"] for f in frame_timeline]

        avg_count = round(float(np.mean(counts)), 1)
        peak_people = int(max(counts))
        peak_density_pct = round(min(150.0, (peak_people / max(1, zone_max_capacity)) * 100.0), 1)
        avg_motion = float(np.mean(motions))
        avg_turbulence = float(np.mean(turbulences))

        # Detect temporal surges (second half vs first half or peak vs start)
        mid = max(1, len(counts) // 2)
        early_avg = float(np.mean(counts[:mid]))
        late_avg = float(np.mean(counts[mid:]))
        surge_ratio = (late_avg - early_avg) / max(1.0, early_avg)

        motion_anomaly_score = round(
            float(np.clip((peak_motion * 14.0) + (avg_turbulence * 42.0) + (max(0.0, surge_ratio) * 35.0), 0.0, 100.0)),
            1,
        )

        # Pattern classification
        detected_patterns: List[Dict[str, Any]] = []
        density_class = self._classify_density(peak_density_pct, thresholds)

        if peak_density_pct >= thresholds["high"]:
            detected_patterns.append(
                {
                    "pattern_type": "overcrowding",
                    "risk_level": density_class,
                    "title": f"High Occupancy Threshold Exceeded ({peak_density_pct}%)",
                    "reason": f"Computer vision detected up to {peak_people} individuals against configured capacity {zone_max_capacity}.",
                    "recommended_action": "Open adjacent overflow lanes and pause inbound turnstile entry.",
                }
            )
        if surge_ratio >= 0.30 or (peak_motion >= 3.2 and late_avg > early_avg):
            detected_patterns.append(
                {
                    "pattern_type": "sudden_surge",
                    "risk_level": "High" if surge_ratio >= 0.45 else "Moderate",
                    "title": "Rapid Crowd Accumulation / Surge Detected",
                    "reason": f"Observed +{round(surge_ratio * 100, 1)}% crowd growth and peak optical flow velocity {round(peak_motion, 2)} px/frame.",
                    "recommended_action": "Deploy crowd marshals along the primary approach corridor to pace arrivals.",
                }
            )
        if avg_turbulence >= 0.52:
            detected_patterns.append(
                {
                    "pattern_type": "unusual_movement",
                    "risk_level": "High" if avg_turbulence >= 0.72 else "Moderate",
                    "title": "Counter-Flow & Directional Turbulence",
                    "reason": f"Farneback optical flow measured directional variance index {round(avg_turbulence, 2)} indicating intersecting or erratic crowd paths.",
                    "recommended_action": "Establish one-way directional barriers to separate opposing pedestrian streams.",
                }
            )
        if peak_people >= max(10, int(zone_max_capacity * 0.4)) and avg_motion < 1.15 and len(counts) > 4:
            detected_patterns.append(
                {
                    "pattern_type": "bottleneck",
                    "risk_level": "Moderate",
                    "title": "Potential Bottleneck / Flow Stagnation",
                    "reason": f"Sustained crowd presence ({avg_count} avg) paired with low mean flow velocity ({round(avg_motion, 2)} px/frame).",
                    "recommended_action": "Inspect gate throughput and widen exit choke points.",
                }
            )

        # Overall risk level
        levels_order = {"Low": 0, "Moderate": 1, "High": 2, "Critical": 3}
        overall_risk = density_class
        for pat in detected_patterns:
            if levels_order.get(pat["risk_level"], 0) > levels_order.get(overall_risk, 0):
                overall_risk = pat["risk_level"]
        if motion_anomaly_score >= 78 and levels_order[overall_risk] < 2:
            overall_risk = "High"

        # Save annotated preview & heatmap preview
        preview_path = Path(preview_dir)
        preview_path.mkdir(parents=True, exist_ok=True)
        annotated_name = f"annotated_{job_tag}.jpg"
        heatmap_name = f"heatmap_{job_tag}.jpg"

        if peak_frame is not None:
            annotated = peak_frame.copy()
            # Draw subtle sage-teal bounding boxes
            for (x, y, w, h, conf) in peak_boxes:
                cv2.rectangle(annotated, (x, y), (x + w, y + h), (106, 128, 100), 2)
                cv2.putText(
                    annotated,
                    f"person {conf:.2f}",
                    (x, max(14, y - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.42,
                    (78, 98, 74),
                    1,
                    cv2.LINE_AA,
                )

            # Draw sparse optical flow motion vectors if available
            if peak_flow_sample is not None:
                step = 32
                for py in range(step // 2, annotated.shape[0], step):
                    for px in range(step // 2, annotated.shape[1], step):
                        fx, fy = peak_flow_sample[py, px]
                        if np.hypot(fx, fy) > 1.2:
                            end_pt = (int(px + fx * 3.0), int(py + fy * 3.0))
                            cv2.arrowedLine(annotated, (px, py), end_pt, (120, 142, 162), 1, tipLength=0.3)

            cv2.putText(
                annotated,
                f"Peak Est: {peak_people} | Density: {peak_density_pct}% | Risk: {overall_risk}",
                (14, annotated.shape[0] - 14),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.52,
                (45, 45, 42),
                2,
                cv2.LINE_AA,
            )
            cv2.imwrite(str(preview_path / annotated_name), annotated)

            # Generate minimalist heatmap overlay
            blurred = cv2.GaussianBlur(heatmap_accum, (35, 35), 0)
            norm_hm = cv2.normalize(blurred, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
            color_hm = cv2.applyColorMap(norm_hm, cv2.COLORMAP_OCEAN)
            # Highlight hot spots in warm amber/terracotta for high intensity
            hot_mask = norm_hm > 145
            color_hm[hot_mask] = np.clip(
                np.stack([norm_hm[hot_mask] * 0.35, norm_hm[hot_mask] * 0.65, norm_hm[hot_mask] * 0.92], axis=-1),
                0,
                255,
            ).astype(np.uint8)
            blended_hm = cv2.addWeighted(peak_frame, 0.58, color_hm, 0.42, 0)
            cv2.imwrite(str(preview_path / heatmap_name), blended_hm)

        summary = {
            "avg_density_per_sqm": round(avg_count / max(1.0, zone_area_sqm), 3),
            "peak_density_per_sqm": round(peak_people / max(1.0, zone_area_sqm), 3),
            "avg_motion_px_per_frame": round(avg_motion, 3),
            "peak_motion_px_per_frame": round(peak_motion, 3),
            "directional_turbulence": round(avg_turbulence, 3),
            "surge_growth_pct": round(surge_ratio * 100, 1),
            "total_hog_detections": sum(f["hog_detections"] for f in frame_timeline),
            "patterns_detected": len(detected_patterns),
        }

        return AnalysisResult(
            engine_name=self.engine_name,
            total_frames=total_frames or processed_count,
            processed_frames=processed_count,
            avg_people_count=avg_count,
            peak_people_count=peak_people,
            peak_density_pct=peak_density_pct,
            motion_anomaly_score=motion_anomaly_score,
            risk_classification=overall_risk,
            detected_patterns=detected_patterns,
            frame_timeline=frame_timeline,
            summary=summary,
            annotated_preview_filename=annotated_name,
            heatmap_preview_filename=heatmap_name,
        )
