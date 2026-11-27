// OSRM servers, tried in order (both serve real OpenStreetMap roads, car profile).
const OSRM_SERVERS = [
  'https://routing.openstreetmap.de/routed-car',
  'https://router.project-osrm.org',
];
const MAX_ROUTES = 3;

async function osrm(coordsLngLat, { alternatives = false, steps = false } = {}) {
  const path = coordsLngLat.map(c => `${c[0]},${c[1]}`).join(';');
  const qs = `overview=full&geometries=geojson&alternatives=${alternatives ? 'true' : 'false'}&steps=${steps}`;
  let lastErr;
  for (const base of OSRM_SERVERS) {
    try {
      const res = await fetch(`${base}/route/v1/driving/${path}?${qs}`);
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const data = await res.json();
      if (data.code !== 'Ok' || !data.routes?.length) throw new Error(data.code || 'No route');
      return data;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

const R = 6371000;
const rad = d => (d * Math.PI) / 180;
function haversine(a, b) { // a, b = [lng, lat]
  const dLat = rad(b[1] - a[1]), dLng = rad(b[0] - a[0]);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// Fraction of route A's sampled points that lie within `tol` metres of route B.
export function overlapFraction(a, b, tol = 150, samples = 60) {
  const stepA = Math.max(1, Math.floor(a.length / samples));
  const stepB = Math.max(1, Math.floor(b.length / 800));
  const bs = b.filter((_, i) => i % stepB === 0);
  let near = 0, total = 0;
  for (let i = 0; i < a.length; i += stepA) {
    total++;
    if (bs.some(p => haversine(a[i], p) < tol + 200)) near++; // +200: B is subsampled
  }
  return total ? near / total : 0;
}

// Point `distM` metres to the side of the route at fraction f (side = +1 / -1).
export function offsetPoint(coords, f, distM, side) {
  const n = coords.length;
  const i = Math.min(n - 2, Math.max(1, Math.round(f * (n - 1))));
  const p = coords[i];
  const q = coords[Math.min(n - 1, i + Math.max(1, Math.floor(n * 0.02)))];
  const o = coords[Math.max(0, i - Math.max(1, Math.floor(n * 0.02)))];
  const bearing = Math.atan2((q[0] - o[0]) * Math.cos(rad(p[1])), q[1] - o[1]); // east/north components
  const theta = bearing + side * (Math.PI / 2);
  const dLat = (distM * Math.cos(theta)) / 111320;
  const dLng = (distM * Math.sin(theta)) / (111320 * Math.cos(rad(p[1])));
  return [p[0] + dLng, p[1] + dLat];
}

function toRoute(route, id, withSteps) {
  return {
    id,
    geometry: route.geometry,
    distance: route.distance,
    duration: route.duration,
    distanceKm: (route.distance / 1000).toFixed(1),
    durationMin: Math.round(route.duration / 60),
    legs: route.legs,
    steps: withSteps ? route.legs?.[0]?.steps || [] : [],
  };
}

// Is `cand` a genuinely different, sensible alternative to the routes already accepted?
function isGoodAlternative(cand, accepted, main) {
  if (cand.distance > main.distance * 1.5 || cand.duration > main.duration * 1.7) return false;
  return accepted.every(r => overlapFraction(cand.geometry.coordinates, r.geometry.coordinates) < 0.85);
}

export async function fetchRoutes(start, end) {
  const s = [start.lng, start.lat], e = [end.lng, end.lat];
  const data = await osrm([s, e], { alternatives: true, steps: true });
  const routes = data.routes.slice(0, MAX_ROUTES).map((r, i) => toRoute(r, i, true));

  // Public OSRM often returns a single route. Ask for more by routing through a
  // via-point beside the main road; every result is still a real road route.
  if (routes.length < MAX_ROUTES) {
    const main = routes[0];
    const coords = main.geometry.coordinates;
    const off = Math.min(60000, Math.max(2000, main.distance * 0.15));
    const tries = [[0.5, 1], [0.5, -1], [0.35, 1], [0.65, -1], [0.35, -1], [0.65, 1]];
    const results = await Promise.allSettled(
      tries.map(([f, side]) => osrm([s, offsetPoint(coords, f, off, side), e]))
    );
    const cands = results
      .filter(r => r.status === 'fulfilled')
      .map(r => toRoute(r.value.routes[0], 0, false))
      .sort((a, b) => a.duration - b.duration);
    for (const c of cands) {
      if (routes.length >= MAX_ROUTES) break;
      if (isGoodAlternative(c, routes, main)) routes.push(c);
    }
  }

  return routes
    .sort((a, b) => a.duration - b.duration)
    .map((r, i) => ({ ...r, id: i }));
}

// Evenly spaced indices into the route geometry (always includes first + last).
export function sampleRouteIndices(geometry, maxPoints = 150) {
  const n = geometry.coordinates.length;
  if (n <= maxPoints) return Array.from({ length: n }, (_, i) => i);
  return Array.from({ length: maxPoints }, (_, k) =>
    Math.round((k * (n - 1)) / (maxPoints - 1))
  );
}

// [lat, lng] points for the sampled indices (GeoJSON is [lng, lat]).
export function sampleRoutePoints(geometry, maxPoints = 150) {
  const idx = sampleRouteIndices(geometry, maxPoints);
  return idx.map(i => [geometry.coordinates[i][1], geometry.coordinates[i][0]]);
}

export function getSegmentColor(congestionLevel) {
  switch (congestionLevel) {
    case 'free_flow': return '#22c55e';
    case 'moderate': return '#f59e0b';
    case 'heavy': return '#ef4444';
    default: return '#3b82f6';
  }
}
