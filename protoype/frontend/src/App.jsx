import React, { useState, useCallback, useEffect } from 'react';
import { Moon, Sun, Activity, PanelLeftClose, PanelLeft } from 'lucide-react';
import MapView from './components/MapView';
import SidePanel from './components/SidePanel';
import LoadingOverlay from './components/LoadingOverlay';
import Toast from './components/Toast';
import { format } from 'date-fns';
import { reverseGeocode } from './utils/geocoding';
import { fetchRoutes, sampleRoutePoints, sampleRouteIndices } from './utils/routing';
import { fetchPrediction } from './utils/api';

export default function App() {
  // Theme
  const [darkMode, setDarkMode] = useState(true);

  // Locations
  const [source, setSource] = useState(null);
  const [destination, setDestination] = useState(null);

  // Routes
  const [routes, setRoutes] = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);

  // Predictions
  const [predictions, setPredictions] = useState(null);

  // Controls
  const [departureTime, setDepartureTime] = useState(new Date());
  const [horizonMinutes, setHorizonMinutes] = useState(15);

  // UI state
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [panelOpen, setPanelOpen] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [mapClickMode, setMapClickMode] = useState(null); // 'source' | 'destination' | null

  const addToast = useCallback((message, type = 'error') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  }, []);

  // Manual "pick on map" mode for places the search can't find.
  const startPickOnMap = useCallback((who) => {
    setMapClickMode(who);
    if (who && window.innerWidth < 1024) setPanelOpen(false); // reveal the map on phones
    if (who) addToast(`Click on the map to set the ${who}. Press Esc to cancel.`, 'info');
  }, [addToast]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setMapClickMode(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleMapPick = useCallback((latlng) => {
    const who = mapClickMode;
    const setter = who === 'source' ? setSource : setDestination;
    const coords = `${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}`;
    setter({ lat: latlng.lat, lng: latlng.lng, displayName: coords });
    setMapClickMode(null);
    setPanelOpen(true);
    addToast(`${who === 'source' ? 'Source' : 'Destination'} set on the map.`, 'info');
    // Look up a readable name in the background; keep the exact clicked point.
    reverseGeocode(latlng.lat, latlng.lng)
      .then(r => setter(prev => (prev && prev.lat === latlng.lat && prev.lng === latlng.lng)
        ? { ...prev, displayName: r.displayName || coords } : prev))
      .catch(() => {});
  }, [mapClickMode, addToast]);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Fetch routes when both source and destination are set
  const handleFetchRoutes = useCallback(async () => {
    if (!source || !destination) return;

    setLoading(true);
    setLoadingMessage('Finding optimal routes...');
    setPredictions(null);

    try {
      const fetchedRoutes = await fetchRoutes(source, destination);
      setRoutes(fetchedRoutes);
      setSelectedRouteIndex(0);
      addToast(`Found ${fetchedRoutes.length} route(s)`, 'success');
    } catch (error) {
      console.error('Route fetch error:', error);
      addToast(error.message || 'Failed to find routes. Please try again.');
      setRoutes([]);
    } finally {
      setLoading(false);
      setLoadingMessage('');
    }
  }, [source, destination, addToast]);

  // Auto-fetch routes when both points are set
  useEffect(() => {
    if (source && destination) {
      handleFetchRoutes();
    }
  }, [source, destination]); // eslint-disable-line react-hooks/exhaustive-deps

  // Predict traffic
  const handlePredict = useCallback(async () => {
    if (routes.length === 0) {
      addToast('Please select a route first.');
      return;
    }

    const selectedRoute = routes[selectedRouteIndex];
    if (!selectedRoute) return;

    setLoading(true);
    setLoadingMessage('Estimating traffic along the route...');

    try {
      const indices = sampleRouteIndices(selectedRoute.geometry);
      const points = sampleRoutePoints(selectedRoute.geometry);
      // Send LOCAL time (no "Z"): the rush-hour logic works on the local hour.
      const result = await fetchPrediction(
        points,
        format(departureTime, "yyyy-MM-dd'T'HH:mm:ss"),
        horizonMinutes
      );
      setPredictions({ ...result, indices });
      addToast('Traffic prediction complete!', 'success');
    } catch (error) {
      console.error('Prediction error:', error);
      addToast(error.response?.data?.detail || 'Prediction failed. Is the backend running?');
    } finally {
      setLoading(false);
      setLoadingMessage('');
    }
  }, [routes, selectedRouteIndex, departureTime, horizonMinutes, addToast]);

  const handleRouteSelect = useCallback((index) => {
    setSelectedRouteIndex(index);
    setPredictions(null);
  }, []);

  const handleSwapLocations = useCallback(() => {
    setSource(destination);
    setDestination(source);
  }, [source, destination]);

  return (
    <div className={`${darkMode ? 'dark' : ''} h-screen w-screen overflow-hidden`}>
      <div className="h-full w-full flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
        {/* Header */}
        <header className="relative z-20 flex items-center justify-between px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-700 text-white shadow-lg shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setPanelOpen(!panelOpen)}
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors lg:hidden"
              title="Toggle panel"
            >
              {panelOpen ? <PanelLeftClose size={20} /> : <PanelLeft size={20} />}
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
                <Activity size={18} />
              </div>
              <div>
                <h1 className="text-base font-bold leading-tight tracking-tight">
                  Traffic Prediction & Route Forecasting
                </h1>
                <p className="text-[11px] text-blue-200 font-medium">
                  Road-structure model + time-of-day traffic estimate • Final Year Research Project
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg hover:bg-white/15 transition-colors"
              title={darkMode ? 'Light mode' : 'Dark mode'}
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        {/* Main content */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Side Panel */}
          <div
            className={`
              absolute lg:relative z-10 h-full transition-all duration-300 ease-in-out
              ${panelOpen ? 'w-full sm:w-96 lg:w-[400px]' : 'w-0'}
            `}
          >
            {panelOpen && (
              <SidePanel
                source={source}
                destination={destination}
                setSource={setSource}
                setDestination={setDestination}
                routes={routes}
                selectedRouteIndex={selectedRouteIndex}
                onRouteSelect={handleRouteSelect}
                predictions={predictions}
                departureTime={departureTime}
                setDepartureTime={setDepartureTime}
                horizonMinutes={horizonMinutes}
                setHorizonMinutes={setHorizonMinutes}
                onPredict={handlePredict}
                onSwapLocations={handleSwapLocations}
                pickMode={mapClickMode}
                onPickOnMap={startPickOnMap}
                loading={loading}
                darkMode={darkMode}
                onClose={() => setPanelOpen(false)}
              />
            )}
          </div>

          {/* Toggle button (desktop) */}
          {!panelOpen && (
            <button
              onClick={() => setPanelOpen(true)}
              className="hidden lg:flex absolute left-2 top-2 z-10 p-2 rounded-lg bg-white dark:bg-slate-800 shadow-lg hover:shadow-xl transition-all border border-slate-200 dark:border-slate-700"
            >
              <PanelLeft size={20} />
            </button>
          )}

          {/* Map */}
          <div className={`flex-1 relative ${mapClickMode ? 'picking-on-map' : ''}`}>
            <MapView
              source={source}
              destination={destination}
              routes={routes}
              selectedRouteIndex={selectedRouteIndex}
              predictions={predictions}
              darkMode={darkMode}
              onMapClick={(latlng) => {
                if (mapClickMode) { handleMapPick(latlng); return; }
                if (!source) {
                  setSource({ ...latlng, displayName: `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}` });
                  addToast('Source set! Now click to set destination.', 'info');
                } else if (!destination) {
                  setDestination({ ...latlng, displayName: `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}` });
                  addToast('Destination set!', 'info');
                }
              }}
              onRouteSelect={handleRouteSelect}
            />

            {/* Map click hint */}
            {mapClickMode && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-3 px-4 py-2 rounded-full bg-amber-500 text-white text-sm font-semibold shadow-lg">
                📍 Click the map to set the {mapClickMode}
                <button onClick={() => setMapClickMode(null)} className="underline text-xs font-medium">Cancel</button>
              </div>
            )}

            {!mapClickMode && (!source || !destination) && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-full bg-black/70 text-white text-sm font-medium backdrop-blur-sm">
                {!source
                  ? '📍 Click the map to set source, or search in the panel'
                  : '📍 Click the map to set destination'}
              </div>
            )}
          </div>
        </div>

        {/* Loading Overlay */}
        {loading && <LoadingOverlay message={loadingMessage} />}

        {/* Toasts */}
        <div className="fixed top-16 right-4 z-50 flex flex-col gap-2">
          {toasts.map(toast => (
            <Toast key={toast.id} {...toast} onDismiss={removeToast} />
          ))}
        </div>
      </div>
    </div>
  );
}
