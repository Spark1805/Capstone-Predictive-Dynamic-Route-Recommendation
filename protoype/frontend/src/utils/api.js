import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

export async function fetchPrediction(coordinates, departureTime, horizonMinutes) {
  const response = await api.post('/api/predict', {
    coordinates,
    departure_time: departureTime,
    horizon_minutes: horizonMinutes,
  });
  return response.data;
}

export async function fetchModelInfo() {
  const response = await api.get('/api/model-info');
  return response.data;
}

export async function fetchHealth() {
  const response = await api.get('/api/health');
  return response.data;
}

export default api;
