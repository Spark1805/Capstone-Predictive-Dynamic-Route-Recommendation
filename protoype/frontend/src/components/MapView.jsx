import React, { useEffect, useRef, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { getSegmentColor } from '../utils/routing';

// Fix default marker icon issue with Leaflet + React bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const INDIA_CENTER = [20.5937, 78.9629];
const INDIA_ZOOM = 5;

const LIGHT_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
// CARTO dark tiles now require an API key, so dark mode reuses OSM tiles
// and darkens them with CSS (see .dark .leaflet-tile-pane in index.css).
const DARK_TILES = LIGHT_TILES;
const LIGHT_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const DARK_ATTR = LIGHT_ATTR;

function createIcon(color, label) {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="
      width: 32px; height: 32px; border-radius: 50% 50% 50% 0;
      background: ${color}; transform: rotate(-45deg);
      display: flex; align-items: center; justify-content: center;
      border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    ">
      <span style="transform: rotate(45deg); color: white; font-weight: bold; font-size: 12px;">${label}</span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
}

const sourceIcon = createIcon('#22c55e', 'S');
const destIcon = createIcon('#ef4444', 'D');

// Component to handle tile layer switching
function TileLayerSwitcher({ darkMode }) {
  const map = useMap();
  const tileLayerRef = useRef(null);

  useEffect(() => {
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(darkMode ? DARK_TILES : LIGHT_TILES, {
      attribution: darkMode ? DARK_ATTR : LIGHT_ATTR,
      maxZoom: 19,
    }).addTo(map);
  }, [darkMode, map]);

  return null;
}

// Component to fit bounds when routes change
function FitBounds({ routes, source, destination }) {
  const map = useMap();

  useEffect(() => {
    if (routes.length > 0) {
      const allCoords = routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
      if (allCoords.length > 0) {
        const bounds = L.latLngBounds(allCoords);
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
      }
    } else if (source && destination) {
      const bounds = L.latLngBounds([
        [source.lat, source.lng],
        [destination.lat, destination.lng],
      ]);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
    }
  }, [routes, source, destination, map]);

  return null;
}

// Component to handle map clicks
function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click: (e) => {
      onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export default function MapView({
  source,
  destination,
  routes,
  selectedRouteIndex,
  predictions,
  darkMode,
  onMapClick,
  onRouteSelect,
}) {
  // Build traffic-colored segments for the selected route
  const trafficSegments = useMemo(() => {
    if (!predictions || !predictions.segments) return [];

    const full = routes[selectedRouteIndex]?.geometry?.coordinates;
    const idx = predictions.indices;
    return predictions.segments.map((seg, i) => {
      // Follow the real road geometry between the two sampled points
      // instead of a straight line that cuts corners.
      const positions =
        full && idx && idx[i + 1] !== undefined
          ? full.slice(idx[i], idx[i + 1] + 1).map(c => [c[1], c[0]])
          : [seg.start, seg.end];
      return {
      positions,
      color: getSegmentColor(seg.congestion_level),
      speed: seg.predicted_speed_kmph,
      congestion: seg.congestion_level,
      index: i,
      };
    });
  }, [predictions, routes, selectedRouteIndex]);

  return (
    <MapContainer
      center={INDIA_CENTER}
      zoom={INDIA_ZOOM}
      className="w-full h-full"
      zoomControl={true}
    >
      <TileLayerSwitcher darkMode={darkMode} />
      <MapClickHandler onMapClick={onMapClick} />
      <FitBounds routes={routes} source={source} destination={destination} />

      {/* Source marker */}
      {source && (
        <Marker position={[source.lat, source.lng]} icon={sourceIcon}>
          <Popup>
            <div className="font-semibold text-green-700">Source</div>
            <div className="text-sm text-gray-600 max-w-[200px]">{source.displayName}</div>
          </Popup>
        </Marker>
      )}

      {/* Destination marker */}
      {destination && (
        <Marker position={[destination.lat, destination.lng]} icon={destIcon}>
          <Popup>
            <div className="font-semibold text-red-700">Destination</div>
            <div className="text-sm text-gray-600 max-w-[200px]">{destination.displayName}</div>
          </Popup>
        </Marker>
      )}

      {/* Alternative routes (non-selected) */}
      {routes.map((route, index) => {
        if (index === selectedRouteIndex) return null;
        const positions = route.geometry.coordinates.map(c => [c[1], c[0]]);
        return (
          <Polyline
            key={`alt-${index}`}
            positions={positions}
            pathOptions={{
              color: '#94a3b8',
              weight: 4,
              opacity: 0.5,
              dashArray: '10, 10',
            }}
            eventHandlers={{
              click: () => onRouteSelect(index),
            }}
          >
            <Popup>
              <div className="text-sm">
                <strong>Route {index + 1}</strong><br />
                {route.distanceKm} km • {route.durationMin} min<br />
                <em className="text-blue-600 cursor-pointer">Click to select</em>
              </div>
            </Popup>
          </Polyline>
        );
      })}

      {/* Selected route (no predictions yet) */}
      {routes[selectedRouteIndex] && !predictions && (
        <Polyline
          positions={routes[selectedRouteIndex].geometry.coordinates.map(c => [c[1], c[0]])}
          pathOptions={{
            color: '#3b82f6',
            weight: 5,
            opacity: 0.8,
          }}
        >
          <Popup>
            <div className="text-sm">
              <strong>Route {selectedRouteIndex + 1}</strong> (selected)<br />
              {routes[selectedRouteIndex].distanceKm} km • {routes[selectedRouteIndex].durationMin} min
            </div>
          </Popup>
        </Polyline>
      )}

      {/* Traffic-colored segments (when predictions exist) */}
      {trafficSegments.map((seg, i) => (
        <Polyline
          key={`traffic-${i}`}
          positions={seg.positions}
          pathOptions={{
            color: seg.color,
            weight: 6,
            opacity: 0.9,
          }}
        >
          <Popup className="speed-popup">
            <div className="text-sm p-1">
              <div className="font-semibold" style={{ color: seg.color }}>
                {seg.congestion === 'free_flow' ? '🟢 Free Flow' :
                 seg.congestion === 'moderate' ? '🟡 Moderate' : '🔴 Heavy'}
              </div>
              <div className="mt-1">
                Speed: <strong>{seg.speed} km/h</strong>
              </div>
              <div className="text-gray-500">Segment {seg.index + 1}</div>
            </div>
          </Popup>
        </Polyline>
      ))}
    </MapContainer>
  );
}
