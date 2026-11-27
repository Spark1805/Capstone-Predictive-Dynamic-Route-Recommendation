"""
main.py — FastAPI backend for Traffic Prediction & Route Forecasting
====================================================================

Endpoints
---------
POST /api/predict      Predict traffic for a given route and departure time.
GET  /api/health       Health-check / readiness probe.
GET  /api/model-info   Metadata about the loaded prediction model.

Run locally
-----------
    cd backend
    pip install -r requirements.txt
    uvicorn main:app --reload --port 8000
"""

from __future__ import annotations

import logging
from datetime import datetime
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

import model_adapter
import places

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
logger = logging.getLogger("traffic_api")

# ---------------------------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Traffic Prediction & Route Forecasting API",
    version="1.0.0",
    description=(
        "Predicts segment-level traffic speed and congestion for a given "
        "route (time-of-day estimate; road-structure model metadata via /api/model-info)."
    ),
)

# CORS — allow all origins during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Request / Response schemas
# ---------------------------------------------------------------------------

class PredictRequest(BaseModel):
    """Input schema for the /api/predict endpoint."""

    coordinates: List[List[float]] = Field(
        ...,
        min_length=2,
        description="Ordered list of [latitude, longitude] waypoints.",
        examples=[[[28.6139, 77.2090], [28.5355, 77.3910]]],
    )
    departure_time: str = Field(
        ...,
        description="ISO-8601 departure timestamp, e.g. '2024-10-20T08:30:00'.",
        examples=["2024-10-20T08:30:00"],
    )
    horizon_minutes: int = Field(
        default=15,
        description="Prediction horizon in minutes. Must be 15, 30, or 60.",
        examples=[15, 30, 60],
    )

    @field_validator("coordinates", mode="before")
    @classmethod
    def validate_coordinates(cls, v: list) -> list:
        for i, point in enumerate(v):
            if len(point) != 2:
                raise ValueError(
                    f"coordinates[{i}] must have exactly 2 elements [lat, lng]."
                )
        return v

    @field_validator("horizon_minutes")
    @classmethod
    def validate_horizon(cls, v: int) -> int:
        if v not in (15, 30, 60):
            raise ValueError("horizon_minutes must be one of 15, 30, or 60.")
        return v


class SegmentResponse(BaseModel):
    start: List[float]
    end: List[float]
    predicted_speed_kmph: float
    congestion_level: str
    distance_km: Optional[float] = None


class SpeedForecastPoint(BaseModel):
    time: str
    speed: float


class PredictResponse(BaseModel):
    segments: List[SegmentResponse]
    predicted_eta_minutes: float
    confidence: float
    speed_forecast: List[SpeedForecastPoint]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    timestamp: str


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.post("/api/predict", response_model=PredictResponse)
async def predict(request: PredictRequest):
    """Predict traffic conditions for the supplied route."""
    logger.info(
        "Prediction request — %d waypoints, departure=%s, horizon=%d min",
        len(request.coordinates),
        request.departure_time,
        request.horizon_minutes,
    )

    try:
        departure_dt = datetime.fromisoformat(request.departure_time)
    except (ValueError, TypeError) as exc:
        logger.warning("Invalid departure_time: %s", exc)
        raise HTTPException(
            status_code=422,
            detail=f"Invalid departure_time format: {exc}",
        )

    try:
        coords_tuples = [tuple(c) for c in request.coordinates]
        result = model_adapter.predict_route(
            coordinates=coords_tuples,
            departure_time=departure_dt,
            horizon_minutes=request.horizon_minutes,
        )
    except ValueError as exc:
        logger.error("Model value error: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.exception("Unexpected error during prediction")
        raise HTTPException(
            status_code=500,
            detail="Internal prediction error. Please try again later.",
        )

    logger.info(
        "Prediction complete — ETA=%.1f min, confidence=%.3f",
        result["predicted_eta_minutes"],
        result["confidence"],
    )
    return result


@app.get("/api/health", response_model=HealthResponse)
async def health():
    """Liveness / readiness probe."""
    return {
        "status": "healthy",
        "model_loaded": True,
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@app.get("/api/model-info")
async def model_info():
    """Return metadata about the loaded prediction model."""
    try:
        info = model_adapter.get_model_info()
    except Exception as exc:
        logger.exception("Failed to retrieve model info")
        raise HTTPException(status_code=500, detail="Could not load model info.")
    return info


@app.get("/api/places")
def search_places(q: str, limit: int = 8):
    """Offline place search (villages, towns, stations, bus stops) from the OSM places layer."""
    return {"results": places.search(q, min(max(limit, 1), 20))}
