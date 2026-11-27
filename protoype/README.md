# 🚦 Traffic Prediction & Route Forecasting

> A full-stack web application for real-time traffic prediction and route forecasting using a trained road-structure model and a time-of-day traffic estimate. Built as a final-year research project.

![Python](https://img.shields.io/badge/Python-3.10+-blue?logo=python)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![FastAPI](https://img.shields.io/badge/FastAPI-0.104-009688?logo=fastapi)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss)

---

## ✨ Features

- **Interactive Map** — Full-screen Leaflet map with OpenStreetMap tiles, dark/light mode
- **Autocomplete Search** — Source/destination inputs with Nominatim geocoding (India only)
- **Real Road Routes** — OSRM-powered routing with up to 3 alternatives
- **Traffic Predictions** — Segment-level speed & congestion estimates (time-of-day heuristic; the Indian dataset has no speed observations)
- **Route Colouring** — Green (free flow) / Orange (moderate) / Red (heavy) overlays
- **Speed Charts** — Recharts-powered visualizations of speed along route and forecast over time
- **Model Info Panel** — Displays model architecture, datasets, and evaluation metrics
- **Responsive Design** — Works on desktop and mobile

## 📐 Architecture

```
┌─────────────────────────────────┐
│         React Frontend          │
│  Leaflet Map · Recharts · TW4   │
│         (Vite dev server)       │
│          localhost:5173          │
└────────────┬────────────────────┘
             │  /api/*  (proxy)
┌────────────▼────────────────────┐
│        FastAPI Backend          │
│   POST /api/predict             │
│   GET  /api/health              │
│   GET  /api/model-info          │
│          localhost:8000          │
└────────────┬────────────────────┘
             │
┌────────────▼────────────────────┐
│      model_adapter.py           │
│  (placeholder → your model)     │
└─────────────────────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- **Node.js** ≥ 18 and **npm**
- **Python** ≥ 3.10

### 1. Clone & install

```bash
git clone <your-repo-url>
cd RESEARCH_PAPER
```

### 2. Backend setup

```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate

pip install -r requirements.txt
```

### 3. Frontend setup

```bash
cd frontend
npm install --legacy-peer-deps
```

### 4. Run both (two terminals)

**Terminal 1 — Backend:**
```bash
cd backend
uvicorn main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

> The Vite dev server proxies `/api/*` requests to `localhost:8000` automatically.

---

## 📁 Project Structure

```
RESEARCH_PAPER/
├── README.md
├── .gitignore
├── backend/
│   ├── main.py               # FastAPI app with all endpoints
│   ├── model_adapter.py       # 🔑 Model interface (swap your model here)
│   └── requirements.txt       # Python dependencies
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── postcss.config.js
    ├── index.html
    ├── .env                   # VITE_API_URL
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── components/
        │   ├── MapView.jsx        # Leaflet map with markers & polylines
        │   ├── SearchPanel.jsx    # Autocomplete search inputs
        │   ├── SidePanel.jsx      # Main side panel layout
        │   ├── RouteSelector.jsx  # Route alternative cards
        │   ├── Controls.jsx       # Departure time & horizon selector
        │   ├── SpeedChart.jsx     # Recharts speed visualizations
        │   ├── ModelInfoCard.jsx  # Model metadata display
        │   ├── LoadingOverlay.jsx # Loading spinner overlay
        │   └── Toast.jsx          # Toast notifications
        └── utils/
            ├── api.js             # Axios API client
            ├── geocoding.js       # Nominatim geocoding
            └── routing.js         # OSRM routing & helpers
```

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/predict` | Predict traffic for route coordinates |
| `GET`  | `/api/health` | Health check |
| `GET`  | `/api/model-info` | Model metadata |

### POST /api/predict

**Request:**
```json
{
  "coordinates": [[28.6139, 77.2090], [28.5355, 77.3910]],
  "departure_time": "2024-10-20T08:30:00",
  "horizon_minutes": 15
}
```

**Response:**
```json
{
  "segments": [
    {
      "start": [28.6139, 77.2090],
      "end": [28.5900, 77.2500],
      "predicted_speed_kmph": 32.5,
      "congestion_level": "moderate",
      "distance_km": 6.2
    }
  ],
  "predicted_eta_minutes": 45.2,
  "confidence": 0.87,
  "speed_forecast": [
    {"time": "08:30", "speed": 35.2},
    {"time": "08:35", "speed": 33.8}
  ]
}
```

## 🔄 Swapping In Your Real Model

Edit **`backend/model_adapter.py`**:

1. Load your trained PyTorch/TensorFlow checkpoint
2. Replace the body of `predict_route()` with your model's inference
3. Keep the **same function signature and return schema**
4. Update `get_model_info()` with your actual metrics

The FastAPI layer needs zero changes — it only calls `model_adapter.predict_route()`.

## 🗂️ Datasets

The model is trained on:
- **Indian Urban Traffic Dataset (2023–24)** — Real traffic data from Indian cities
- **METR-LA** — Los Angeles highway sensor data (207 sensors)
- **PEMS-BAY** — San Francisco Bay Area traffic data (325 sensors)

## 🛠️ Technologies

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 8, Tailwind CSS 4 |
| Map | Leaflet + react-leaflet |
| Charts | Recharts |
| Icons | Lucide React |
| Backend | Python, FastAPI, Pydantic |
| Model | Road-structure link predictor (trained) + heuristic traffic layer |
| Routing | OSRM (free, no API key) |
| Geocoding | Nominatim (free, no API key) |

## 📝 Notes

- All external services (OSRM, Nominatim, OpenStreetMap tiles) are **free** and require **no API keys**
- Nominatim has a rate limit of 1 request/second (enforced in the frontend)
- The placeholder model uses deterministic noise seeded by coordinates for reproducible results
- Dark mode uses CartoDB dark tiles for the map


## Place search
`GET /api/places?q=...` searches ~193k named places (villages, towns, bus stops, stations) built from the OSM *-zone.geojson files (`backend/data/places.json.gz`). The search box combines it with Nominatim.
