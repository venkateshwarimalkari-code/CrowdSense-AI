from pathlib import Path
from typing import Dict, List
import cv2
import numpy as np


def _draw_pedestrian(frame: np.ndarray, x: int, y: int, scale: float, stride_phase: float, jacket_bgr: tuple):
    """Draw an upright human silhouette with head, torso, and animated legs for CV testing."""
    h = int(68 * scale)
    w = int(24 * scale)
    head_r = max(4, int(6 * scale))

    # Ground shadow
    cv2.ellipse(frame, (x, y + h // 2), (int(w * 0.55), max(3, int(4 * scale))), 0, 0, 360, (165, 162, 154), -1)

    # Legs (walking stride)
    leg_offset = int(np.sin(stride_phase) * 6 * scale)
    hip_y = y + int(h * 0.1)
    foot_y = y + h // 2
    cv2.line(frame, (x - int(3 * scale), hip_y), (x - int(4 * scale) + leg_offset, foot_y), (58, 62, 68), max(2, int(4 * scale)))
    cv2.line(frame, (x + int(3 * scale), hip_y), (x + int(4 * scale) - leg_offset, foot_y), (48, 52, 58), max(2, int(4 * scale)))

    # Torso
    torso_top = y - int(h * 0.30)
    torso_bot = hip_y + 2
    cv2.rectangle(
        frame,
        (x - w // 2, torso_top),
        (x + w // 2, torso_bot),
        jacket_bgr,
        -1,
    )

    # Head
    cv2.circle(frame, (x, torso_top - head_r - 1), head_r, (205, 185, 168), -1)
    cv2.circle(frame, (x, torso_top - head_r - 2), head_r, (70, 62, 56), 1)


def _generate_clip(
    output_path: Path,
    title: str,
    num_agents: int,
    bottleneck_mode: bool = False,
    surge_mode: bool = False,
    seed: int = 42,
):
    rng = np.random.default_rng(seed)
    width, height = 640, 360
    fps = 15
    total_frames = 90  # 6 seconds of smooth real MP4 footage

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(output_path), fourcc, fps, (width, height))

    # Build clean architectural plaza background
    bg = np.full((height, width, 3), (235, 233, 228), dtype=np.uint8)
    # Perspective walkways / tiles
    for gx in range(0, width, 64):
        cv2.line(bg, (gx, 80), (gx, height), (218, 215, 208), 1)
    for gy in range(80, height, 45):
        cv2.line(bg, (0, gy), (width, gy), (218, 215, 208), 1)
    # Gate barriers
    cv2.rectangle(bg, (0, 0), (width, 78), (210, 208, 200), -1)
    cv2.line(bg, (0, 78), (width, 78), (150, 148, 140), 2)
    if bottleneck_mode:
        cv2.rectangle(bg, (255, 78), (275, 200), (145, 152, 146), -1)
        cv2.rectangle(bg, (395, 78), (415, 200), (145, 152, 146), -1)

    palette = [
        (98, 118, 108),
        (134, 116, 98),
        (106, 126, 142),
        (82, 92, 98),
        (148, 132, 118),
        (88, 112, 114),
    ]

    agents = []
    for i in range(num_agents):
        agents.append(
            {
                "x": float(rng.uniform(40, width - 40)),
                "y": float(rng.uniform(115, height - 45)),
                "vx": float(rng.choice([-1, 1]) * rng.uniform(1.4, 3.2)),
                "vy": float(rng.uniform(-0.8, 0.8)),
                "scale": float(rng.uniform(0.95, 1.25)),
                "phase": float(rng.uniform(0, 6.28)),
                "color": palette[i % len(palette)],
            }
        )

    for f_idx in range(total_frames):
        frame = bg.copy()

        # Subtle surge halfway through in surge_mode
        if surge_mode and f_idx >= 35:
            speed_mult = 2.4
        else:
            speed_mult = 1.0

        # Draw sorted by y for realistic depth occlusion
        for ag in agents:
            if bottleneck_mode and 245 < ag["x"] < 425 and ag["y"] < 210:
                ag["x"] += ag["vx"] * 0.35
                ag["y"] += 0.65
            elif surge_mode and f_idx >= 35:
                # Converge briskly toward central concourse
                dx = (width * 0.52) - ag["x"]
                dy = (height * 0.58) - ag["y"]
                norm = max(1.0, float(np.hypot(dx, dy)))
                ag["x"] += (dx / norm) * 2.8 + ag["vx"] * 0.4
                ag["y"] += (dy / norm) * 1.4
            else:
                ag["x"] += ag["vx"] * speed_mult
                ag["y"] += ag["vy"] * speed_mult

            if ag["x"] < 28 or ag["x"] > width - 28:
                ag["vx"] *= -1
                ag["x"] = np.clip(ag["x"], 28, width - 28)
            if ag["y"] < 110 or ag["y"] > height - 38:
                ag["vy"] *= -1
                ag["y"] = np.clip(ag["y"], 110, height - 38)
            ag["phase"] += 0.25 * speed_mult

        for ag in sorted(agents, key=lambda item: item["y"]):
            _draw_pedestrian(
                frame,
                int(ag["x"]),
                int(ag["y"]),
                ag["scale"],
                ag["phase"],
                ag["color"],
            )

        cv2.putText(
            frame,
            f"CrowdSense Sample | {title} | Frame {f_idx + 1}/{total_frames}",
            (14, 26),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.48,
            (72, 72, 68),
            1,
            cv2.LINE_AA,
        )
        writer.write(frame)

    writer.release()


def ensure_sample_videos(samples_dir: Path) -> List[Dict[str, str]]:
    """Generate deterministic local sample MP4 clips for immediate CV demonstration."""
    samples_dir.mkdir(parents=True, exist_ok=True)
    specs = [
        {
            "filename": "stadium_gate_a.mp4",
            "label": "North Gate Turnstiles (Bottleneck Scenario)",
            "title": "North Gate A",
            "num_agents": 18,
            "bottleneck_mode": True,
            "surge_mode": False,
            "seed": 101,
        },
        {
            "filename": "main_plaza_b.mp4",
            "label": "Central Concourse Plaza (Surge Scenario)",
            "title": "Central Plaza B",
            "num_agents": 26,
            "bottleneck_mode": False,
            "surge_mode": True,
            "seed": 202,
        },
    ]

    results = []
    for spec in specs:
        out_path = samples_dir / spec["filename"]
        if not out_path.exists() or out_path.stat().st_size < 1024:
            _generate_clip(
                output_path=out_path,
                title=spec["title"],
                num_agents=spec["num_agents"],
                bottleneck_mode=spec["bottleneck_mode"],
                surge_mode=spec["surge_mode"],
                seed=spec["seed"],
            )
        results.append(
            {
                "filename": spec["filename"],
                "label": spec["label"],
                "path": str(out_path),
            }
        )
    return results
