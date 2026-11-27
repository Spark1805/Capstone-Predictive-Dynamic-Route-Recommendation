const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

let lastRequestTime = 0;

async function rateLimitedFetch(url) {
  const now = Date.now();
  const timeSinceLast = now - lastRequestTime;
  if (timeSinceLast < 1000) {
    await new Promise(resolve => setTimeout(resolve, 1000 - timeSinceLast));
  }
  lastRequestTime = Date.now();

  const response = await fetch(url, {
    headers: {
      'Accept-Language': 'en',
    },
  });

  if (!response.ok) {
    throw new Error(`Geocoding failed: ${response.statusText}`);
  }
  return response.json();
}

const API_BASE = import.meta.env.VITE_API_URL || '';

async function searchLocalPlaces(query) {
  try {
    const r = await fetch(`${API_BASE}/api/places?q=${encodeURIComponent(query)}&limit=6`);
    if (!r.ok) return [];
    const data = await r.json();
    return data.results.map(p => ({
      displayName: `${p.name} (${p.type}), ${p.zone} India`,
      lat: p.lat,
      lng: p.lng,
      type: p.type,
      importance: 1,
      source: 'local',
    }));
  } catch {
    return [];
  }
}

async function searchNominatim(query) {
  try {
    const url = `${NOMINATIM_BASE}/search?format=json&countrycodes=in&q=${encodeURIComponent(query)}&limit=5&addressdetails=1`;
    const results = await rateLimitedFetch(url);
    return results.map(r => ({
      displayName: r.display_name,
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      type: r.type,
      importance: r.importance,
      source: 'nominatim',
    }));
  } catch {
    return [];
  }
}

// Offline place list (villages, towns, stations, bus stops) + Nominatim (streets, landmarks, cities).
export async function searchPlaces(query) {
  if (!query || query.trim().length < 2) return [];
  const [local, remote] = await Promise.all([searchLocalPlaces(query), searchNominatim(query)]);
  const merged = [...remote.slice(0, 4), ...local];
  const seen = [];
  return merged.filter(p => {
    if (seen.some(q => Math.abs(q.lat - p.lat) < 0.002 && Math.abs(q.lng - p.lng) < 0.002)) return false;
    seen.push(p);
    return true;
  }).slice(0, 8);
}

export async function reverseGeocode(lat, lng) {
  const url = `${NOMINATIM_BASE}/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`;
  const result = await rateLimitedFetch(url);

  return {
    displayName: result.display_name,
    lat: parseFloat(result.lat),
    lng: parseFloat(result.lon),
  };
}
