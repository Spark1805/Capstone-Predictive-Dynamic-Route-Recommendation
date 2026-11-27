import React from 'react';
import { X, Clock, Route, TrendingUp, Shield, ArrowRight } from 'lucide-react';
import SearchPanel from './SearchPanel';
import Controls from './Controls';
import RouteSelector from './RouteSelector';
import SpeedChart from './SpeedChart';
import ModelInfoCard from './ModelInfoCard';

export default function SidePanel({
  source,
  destination,
  setSource,
  setDestination,
  routes,
  selectedRouteIndex,
  onRouteSelect,
  predictions,
  departureTime,
  setDepartureTime,
  horizonMinutes,
  setHorizonMinutes,
  onPredict,
  onSwapLocations,
  pickMode,
  onPickOnMap,
  loading,
  darkMode,
  onClose,
}) {
  const selectedRoute = routes[selectedRouteIndex];

  return (
    <div className="h-full w-full bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 flex flex-col shadow-xl">
      {/* Panel Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700 shrink-0">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          Route Planner
        </h2>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
        {/* Search */}
        <SearchPanel
          source={source}
          destination={destination}
          setSource={setSource}
          setDestination={setDestination}
          onSwapLocations={onSwapLocations}
          pickMode={pickMode}
          onPickOnMap={onPickOnMap}
          darkMode={darkMode}
        />

        {/* Divider */}
        <div className="border-t border-slate-200 dark:border-slate-700" />

        {/* Controls */}
        <Controls
          departureTime={departureTime}
          setDepartureTime={setDepartureTime}
          horizonMinutes={horizonMinutes}
          setHorizonMinutes={setHorizonMinutes}
          onPredict={onPredict}
          loading={loading}
          hasRoutes={routes.length > 0}
        />

        {/* Route Selector */}
        {routes.length > 0 && (
          <>
            <div className="border-t border-slate-200 dark:border-slate-700" />
            <RouteSelector
              routes={routes}
              selectedRouteIndex={selectedRouteIndex}
              onRouteSelect={onRouteSelect}
              predictions={predictions}
            />
          </>
        )}

        {/* Route Summary with Prediction */}
        {predictions && selectedRoute && (
          <>
            <div className="border-t border-slate-200 dark:border-slate-700" />
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Prediction Summary
              </h3>

              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-4 space-y-3">
                {/* Distance */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Route size={14} />
                    <span className="text-sm">Total Distance</span>
                  </div>
                  <span className="font-semibold text-sm">{selectedRoute.distanceKm} km</span>
                </div>

                {/* Base ETA */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Clock size={14} />
                    <span className="text-sm">Base ETA</span>
                  </div>
                  <span className="text-sm">{selectedRoute.durationMin} min</span>
                </div>

                {/* Predicted ETA */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                    <TrendingUp size={14} />
                    <span className="text-sm font-semibold">Predicted ETA</span>
                  </div>
                  <span className="font-bold text-blue-600 dark:text-blue-400 text-lg">
                    {Math.round(predictions.predicted_eta_minutes)} min
                  </span>
                </div>

                {/* Time difference */}
                {(() => {
                  const diff = Math.round(predictions.predicted_eta_minutes) - selectedRoute.durationMin;
                  const isSlower = diff > 0;
                  return (
                    <div className={`flex items-center justify-center gap-1 py-1 rounded-lg text-xs font-medium ${
                      isSlower
                        ? 'bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                        : 'bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400'
                    }`}>
                      <ArrowRight size={12} className={isSlower ? 'rotate-90' : '-rotate-90'} />
                      {Math.abs(diff)} min {isSlower ? 'slower' : 'faster'} than base
                    </div>
                  );
                })()}

                {/* Confidence */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Shield size={14} />
                    <span className="text-sm">Confidence</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-1.5 rounded-full bg-slate-200 dark:bg-slate-600 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-green-500"
                        style={{ width: `${predictions.confidence * 100}%` }}
                      />
                    </div>
                    <span className="font-semibold text-sm">
                      {(predictions.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Traffic Distribution */}
                {predictions.segments && (
                  <div className="pt-2 border-t border-blue-100 dark:border-blue-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">Traffic Distribution</div>
                    <div className="flex gap-3 text-xs">
                      <div className="flex items-center gap-1">
                        <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                        <span>Free: {predictions.segments.filter(s => s.congestion_level === 'free_flow').length}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                        <span>Moderate: {predictions.segments.filter(s => s.congestion_level === 'moderate').length}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                        <span>Heavy: {predictions.segments.filter(s => s.congestion_level === 'heavy').length}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Speed Charts */}
        {predictions && (
          <>
            <div className="border-t border-slate-200 dark:border-slate-700" />
            <SpeedChart predictions={predictions} darkMode={darkMode} />
          </>
        )}

        {/* Model Info */}
        <div className="border-t border-slate-200 dark:border-slate-700" />
        <ModelInfoCard darkMode={darkMode} />

        {/* Bottom padding */}
        <div className="h-4" />
      </div>
    </div>
  );
}
