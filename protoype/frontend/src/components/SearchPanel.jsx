import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Search, MapPin, ArrowUpDown, Navigation, X, Crosshair } from 'lucide-react';
import { searchPlaces, reverseGeocode } from '../utils/geocoding';

export default function SearchPanel({
  source,
  destination,
  setSource,
  setDestination,
  onSwapLocations,
  pickMode,
  onPickOnMap,
  darkMode,
}) {
  const [sourceQuery, setSourceQuery] = useState('');
  const [destQuery, setDestQuery] = useState('');
  const [sourceSuggestions, setSourceSuggestions] = useState([]);
  const [destSuggestions, setDestSuggestions] = useState([]);
  const [showSourceDropdown, setShowSourceDropdown] = useState(false);
  const [showDestDropdown, setShowDestDropdown] = useState(false);
  const [locatingUser, setLocatingUser] = useState(false);

  const sourceDebounceRef = useRef(null);
  const destDebounceRef = useRef(null);
  const sourceRef = useRef(null);
  const destRef = useRef(null);

  // Sync display names
  useEffect(() => {
    if (source) setSourceQuery(source.displayName || '');
  }, [source]);

  useEffect(() => {
    if (destination) setDestQuery(destination.displayName || '');
  }, [destination]);

  const handleSourceSearch = useCallback((value) => {
    setSourceQuery(value);
    if (sourceDebounceRef.current) clearTimeout(sourceDebounceRef.current);

    if (value.length < 2) {
      setSourceSuggestions([]);
      setShowSourceDropdown(false);
      return;
    }

    sourceDebounceRef.current = setTimeout(async () => {
      try {
        const results = await searchPlaces(value);
        setSourceSuggestions(results);
        setShowSourceDropdown(true);
      } catch (e) {
        console.error('Search error:', e);
      }
    }, 300);
  }, []);

  const handleDestSearch = useCallback((value) => {
    setDestQuery(value);
    if (destDebounceRef.current) clearTimeout(destDebounceRef.current);

    if (value.length < 2) {
      setDestSuggestions([]);
      setShowDestDropdown(false);
      return;
    }

    destDebounceRef.current = setTimeout(async () => {
      try {
        const results = await searchPlaces(value);
        setDestSuggestions(results);
        setShowDestDropdown(true);
      } catch (e) {
        console.error('Search error:', e);
      }
    }, 300);
  }, []);

  const selectSource = useCallback((place) => {
    setSource(place);
    setSourceQuery(place.displayName);
    setShowSourceDropdown(false);
    setSourceSuggestions([]);
  }, [setSource]);

  const selectDest = useCallback((place) => {
    setDestination(place);
    setDestQuery(place.displayName);
    setShowDestDropdown(false);
    setDestSuggestions([]);
  }, [setDestination]);

  const handleUseMyLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await reverseGeocode(
            position.coords.latitude,
            position.coords.longitude
          );
          setSource(result);
          setSourceQuery(result.displayName);
        } catch (e) {
          console.error('Reverse geocode error:', e);
        } finally {
          setLocatingUser(false);
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
        setLocatingUser(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [setSource]);

  const clearSource = useCallback(() => {
    setSource(null);
    setSourceQuery('');
    setSourceSuggestions([]);
  }, [setSource]);

  const clearDest = useCallback(() => {
    setDestination(null);
    setDestQuery('');
    setDestSuggestions([]);
  }, [setDestination]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (sourceRef.current && !sourceRef.current.contains(e.target)) {
        setShowSourceDropdown(false);
      }
      if (destRef.current && !destRef.current.contains(e.target)) {
        setShowDestDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="space-y-3">
      {/* Source Input */}
      <div ref={sourceRef} className="relative">
        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 block">
          Source
        </label>
        <div className="relative flex items-center">
          <MapPin size={16} className="absolute left-3 text-green-500" />
          <input
            type="text"
            value={sourceQuery}
            onChange={(e) => handleSourceSearch(e.target.value)}
            onFocus={() => sourceSuggestions.length > 0 && setShowSourceDropdown(true)}
            placeholder="Enter source location..."
            className="w-full pl-9 pr-8 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all placeholder:text-slate-400"
          />
          {sourceQuery && (
            <button onClick={clearSource} className="absolute right-2 text-slate-400 hover:text-slate-600">
              <X size={14} />
            </button>
          )}
        </div>

        {/* Use my location button */}
        <button
          onClick={handleUseMyLocation}
          disabled={locatingUser}
          className="mt-1.5 flex items-center gap-1.5 text-xs text-blue-500 hover:text-blue-600 font-medium transition-colors disabled:opacity-50"
        >
          <Navigation size={12} />
          {locatingUser ? 'Locating...' : 'Use my location'}
        </button>
        <button
          onClick={() => { setShowSourceDropdown(false); onPickOnMap && onPickOnMap(pickMode === 'source' ? null : 'source'); }}
          className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium transition-colors ${pickMode === 'source' ? 'text-amber-600' : 'text-blue-500 hover:text-blue-600'}`}
        >
          <Crosshair size={12} />
          {pickMode === 'source' ? 'Click on the map... (cancel)' : 'Pick on map'}
        </button>

        {/* Not found helper */}
        {showSourceDropdown && sourceSuggestions.length === 0 && sourceQuery.length >= 2 && (
          <div className="mt-1 px-3 py-2 text-xs rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300">
            Place not found. Use <b>Pick on map</b> to select it manually.
          </div>
        )}

        {/* Source suggestions dropdown */}
        {showSourceDropdown && sourceSuggestions.length > 0 && (
          <div className="absolute z-50 w-full mt-1 bg-white dark:bg-slate-700 rounded-lg shadow-xl border border-slate-200 dark:border-slate-600 max-h-48 overflow-y-auto">
            {sourceSuggestions.map((place, i) => (
              <button
                key={i}
                onClick={() => selectSource(place)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 dark:hover:bg-slate-600 transition-colors border-b border-slate-100 dark:border-slate-600 last:border-0"
              >
                <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {place.displayName.split(',')[0]}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {place.displayName}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Swap Button */}
      <div className="flex justify-center">
        <button
          onClick={onSwapLocations}
          disabled={!source && !destination}
          className="p-1.5 rounded-full border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-30"
          title="Swap source and destination"
        >
          <ArrowUpDown size={14} className="text-slate-500" />
        </button>
      </div>

      {/* Destination Input */}
      <div ref={destRef} className="relative">
        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 block">
          Destination
        </label>
        <div className="relative flex items-center">
          <MapPin size={16} className="absolute left-3 text-red-500" />
          <input
            type="text"
            value={destQuery}
            onChange={(e) => handleDestSearch(e.target.value)}
            onFocus={() => destSuggestions.length > 0 && setShowDestDropdown(true)}
            placeholder="Enter destination..."
            className="w-full pl-9 pr-8 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all placeholder:text-slate-400"
          />
          {destQuery && (
            <button onClick={clearDest} className="absolute right-2 text-slate-400 hover:text-slate-600">
              <X size={14} />
            </button>
          )}
        </div>

<button
          onClick={() => { setShowDestDropdown(false); onPickOnMap && onPickOnMap(pickMode === 'destination' ? null : 'destination'); }}
          className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium transition-colors ${pickMode === 'destination' ? 'text-amber-600' : 'text-blue-500 hover:text-blue-600'}`}
        >
          <Crosshair size={12} />
          {pickMode === 'destination' ? 'Click on the map... (cancel)' : 'Pick on map'}
        </button>

        {/* Not found helper */}
        {showDestDropdown && destSuggestions.length === 0 && destQuery.length >= 2 && (
          <div className="mt-1 px-3 py-2 text-xs rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300">
            Place not found. Use <b>Pick on map</b> to select it manually.
          </div>
        )}

        {/* Destination suggestions dropdown */}
        {showDestDropdown && destSuggestions.length > 0 && (
          <div className="absolute z-50 w-full mt-1 bg-white dark:bg-slate-700 rounded-lg shadow-xl border border-slate-200 dark:border-slate-600 max-h-48 overflow-y-auto">
            {destSuggestions.map((place, i) => (
              <button
                key={i}
                onClick={() => selectDest(place)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 dark:hover:bg-slate-600 transition-colors border-b border-slate-100 dark:border-slate-600 last:border-0"
              >
                <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {place.displayName.split(',')[0]}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {place.displayName}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
