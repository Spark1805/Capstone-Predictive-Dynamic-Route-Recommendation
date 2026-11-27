"""
model_adapter.py — Traffic Prediction Model Adapter
====================================================

This module provides the interface between the FastAPI backend and the
underlying traffic-prediction model.

**Current implementation**: A deterministic placeholder that simulates
realistic traffic patterns (rush-hour effects, weekday/weekend differences,
segment-level variation) so the frontend can be developed and tested without
a trained deep-learning model.

**To swap in your real model**:
    1. Load your trained PyTorch / TensorFlow checkpoint in an ``_init()``
       function or at module level.
    2. Replace the body of ``predict_route()`` with a call to your model's
       inference pipeline.  Keep the **same function signature and return
       schema** so the FastAPI layer needs zero changes.
    3. Update ``get_model_info()`` with your actual model metadata.

The placeholder uses only the Python standard library plus NumPy, so it runs
anywhere without a GPU.
"""

from __future__ import annotations

import hashlib
import math
from datetime import datetime, timedelta
from typing import Dict, List, Tuple

import numpy as np


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def predict_route(
    coordinates: List[Tuple[float, float]],
    departure_time: datetime,
    horizon_minutes: int = 15,
) -> dict:
    """Return segment-level traffic predictions for a route.

    Parameters
    ----------
    coordinates : list of (latitude, longitude) pairs
        Ordered waypoints that define the route.  At least two points are
        required (origin and destination).
    departure_time : datetime
        When the trip is expected to start (timezone-naive or aware).
    horizon_minutes : int, optional
        Prediction horizon — one of {15, 30, 60}.  Affects the confidence
        score (longer horizons → lower confidence).

    Returns
    -------
    dict
        {
            "segments": [
                {
                    "start": [lat, lng],
                    "end":   [lat, lng],
                    "predicted_speed_kmph": float,
                    "congestion_level": "free_flow" | "moderate" | "heavy",
                    "distance_km": float,
                }
            ],
            "predicted_eta_minutes": float,
            "confidence": float,               # 0.70 – 0.95
            "speed_forecast": [                 # 12 points over the next hour
                {"time": "HH:MM", "speed": float},
                ...
            ],
        }
    """
    if len(coordinates) < 2:
        raise ValueError("At least two coordinate pairs are required.")
    if horizon_minutes not in (15, 30, 60):
        raise ValueError("horizon_minutes must be 15, 30, or 60.")

    # --- Build per-segment predictions ---
    segments: List[dict] = []
    total_eta_hours = 0.0

    for i in range(len(coordinates) - 1):
        start = coordinates[i]
        end = coordinates[i + 1]

        dist_km = _haversine(start, end)
        speed = _predict_segment_speed(start, end, departure_time)
        congestion = _congestion_label(speed)

        # Accumulate ETA (avoid division by zero)
        segment_time_h = dist_km / max(speed, 1.0)
        total_eta_hours += segment_time_h

        segments.append(
            {
                "start": list(start),
                "end": list(end),
                "predicted_speed_kmph": round(speed, 1),
                "congestion_level": congestion,
                "distance_km": round(dist_km, 3),
            }
        )

    # --- Confidence score ---
    confidence = _compute_confidence(departure_time, horizon_minutes)

    # --- Speed forecast (12 time-steps over the next 60 min) ---
    speed_forecast = _build_speed_forecast(coordinates, departure_time)

    return {
        "segments": segments,
        "predicted_eta_minutes": round(total_eta_hours * 60, 1),
        "confidence": round(confidence, 3),
        "speed_forecast": speed_forecast,
    }


def get_model_info() -> dict:
    """Return metadata about the models used by this app.

    All numbers below come from the real training run
    (outputs/metadata/road_structure_training_summary.json).
    """
    return {
        "model_name": "Road-Structure Link Predictor",
        "architecture": "Graph node-embedding model (32-d) for directed road-link prediction",
        "datasets": ["OpenStreetMap India road network (6 zones)"],
        "metrics": {
            "Val loss": 0.4835,
            "Nodes": "86,611",
            "Edges": "100,000",
        },
        "training_epochs": 360,
        "features": [
            "Road topology",
            "Directed edges",
            "32-d node embeddings",
        ],
        "prediction_horizons": [15, 30, 60],
        "last_updated": "2026-10-12",
        "notes": (
            "Traffic speeds shown on the map are a time-of-day estimate "
            "(rush-hour heuristic), not a trained forecast: the Indian "
            "dataset has no speed/timestamp observations."
        ),
    }


# ---------------------------------------------------------------------------
# Internal helpers — deterministic placeholder logic
# ---------------------------------------------------------------------------

def _haversine(p1: Tuple[float, float], p2: Tuple[float, float]) -> float:
    """Return the great-circle distance in km between two (lat, lng) points."""
    R = 6371.0  # Earth radius in km
    lat1, lon1 = math.radians(p1[0]), math.radians(p1[1])
    lat2, lon2 = math.radians(p2[0]), math.radians(p2[1])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    )
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _seed_from_coords(
    start: Tuple[float, float], end: Tuple[float, float]
) -> int:
    """Derive a deterministic seed from segment coordinates.

    This ensures the same query always gets the same "random" variation,
    making the placeholder reproducible and testable.
    """
    raw = f"{start[0]:.6f},{start[1]:.6f}-{end[0]:.6f},{end[1]:.6f}"
    return int(hashlib.md5(raw.encode()).hexdigest()[:8], 16)


def _time_of_day_factor(hour: float) -> float:
    """Return a multiplier (0–1) representing how 'rushed' the hour is.

    Higher values → more congestion → lower speeds.

    Pattern
    -------
    * 08:00–10:00  morning rush  → factor ≈ 0.75–0.85
    * 17:00–20:00  evening rush  → factor ≈ 0.80–0.90
    * 23:00–05:00  night          → factor ≈ 0.05–0.15
    * Other hours                 → factor ≈ 0.30–0.50
    """
    # Model as a sum of two Gaussian-like bumps for rush hours
    morning_rush = 0.85 * math.exp(-0.5 * ((hour - 9.0) / 1.0) ** 2)
    evening_rush = 0.90 * math.exp(-0.5 * ((hour - 18.0) / 1.5) ** 2)
    # Baseline activity curve (low at night, moderate mid-day)
    baseline = 0.35 * (0.5 + 0.5 * math.sin(math.pi * (hour - 6) / 12)) if 5 <= hour <= 23 else 0.10
    return min(max(morning_rush + evening_rush + baseline, 0.05), 1.0)


def _day_of_week_factor(weekday: int) -> float:
    """Return a congestion multiplier based on day of week (0=Mon … 6=Sun).

    Weekdays are heavier; weekends are lighter.
    """
    if weekday < 5:  # Mon–Fri
        return 1.0
    elif weekday == 5:  # Saturday
        return 0.70
    else:  # Sunday
        return 0.55


def _predict_segment_speed(
    start: Tuple[float, float],
    end: Tuple[float, float],
    dt: datetime,
) -> float:
    """Predict the average speed (km/h) for a single segment.

    Combines time-of-day, day-of-week, and per-segment deterministic noise.
    Result is clamped to [10, 80] km/h.
    """
    hour = dt.hour + dt.minute / 60.0
    tod = _time_of_day_factor(hour)
    dow = _day_of_week_factor(dt.weekday())

    # Congestion index (0 = free-flow, 1 = fully congested)
    congestion_index = tod * dow

    # Base free-flow speed
    free_flow_speed = 72.0  # km/h

    # Per-segment deterministic noise (±12 km/h)
    seed = _seed_from_coords(start, end)
    rng = np.random.RandomState(seed)
    noise = rng.uniform(-12.0, 12.0)

    # Speed decreases linearly with congestion
    speed = free_flow_speed * (1.0 - 0.80 * congestion_index) + noise

    return float(np.clip(speed, 10.0, 80.0))


def _congestion_label(speed_kmph: float) -> str:
    """Map a speed to a human-readable congestion level."""
    if speed_kmph > 50.0:
        return "free_flow"
    elif speed_kmph >= 25.0:
        return "moderate"
    else:
        return "heavy"


def _compute_confidence(dt: datetime, horizon_minutes: int) -> float:
    """Compute a confidence score in [0.70, 0.95].

    Confidence is lower during rush hours (harder to predict) and for
    longer prediction horizons.
    """
    hour = dt.hour + dt.minute / 60.0
    tod = _time_of_day_factor(hour)

    # Horizon penalty: 15 min → 0, 30 min → 0.04, 60 min → 0.10
    horizon_penalty = {15: 0.0, 30: 0.04, 60: 0.10}.get(horizon_minutes, 0.05)

    # Base confidence is high; subtract for rush-hour uncertainty & horizon
    confidence = 0.95 - 0.15 * tod - horizon_penalty

    return float(np.clip(confidence, 0.70, 0.95))


def _build_speed_forecast(
    coordinates: List[Tuple[float, float]],
    departure_time: datetime,
    n_points: int = 12,
) -> List[dict]:
    """Generate a forecast of average route speed at 12 time-steps.

    Each step is 5 minutes apart, covering the next 60 minutes.  The speed
    at each step is the mean predicted speed across all segments at that
    future time.
    """
    forecast: List[dict] = []
    for step in range(n_points):
        future_dt = departure_time + timedelta(minutes=step * 5)
        speeds = [
            _predict_segment_speed(coordinates[i], coordinates[i + 1], future_dt)
            for i in range(len(coordinates) - 1)
        ]
        avg_speed = float(np.mean(speeds)) if speeds else 0.0
        forecast.append(
            {
                "time": future_dt.strftime("%H:%M"),
                "speed": round(avg_speed, 1),
            }
        )
    return forecast
