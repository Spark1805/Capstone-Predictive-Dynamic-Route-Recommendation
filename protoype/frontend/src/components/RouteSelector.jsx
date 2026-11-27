import React from 'react';
import { Route, Clock, Gauge, TrendingUp } from 'lucide-react';

export default function RouteSelector({
  routes,
  selectedRouteIndex,
  onRouteSelect,
  predictions,
}) {
  if (routes.length === 0) return null;

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
        Available Routes
      </h3>
      {routes.map((route, index) => {
        const isSelected = index === selectedRouteIndex;
        const hasPredictions = isSelected && predictions;

        // Calculate traffic distribution for this route
        let trafficBar = null;
        if (hasPredictions && predictions.segments) {
          const total = predictions.segments.length;
          const freeFlow = predictions.segments.filter(s => s.congestion_level === 'free_flow').length;
          const moderate = predictions.segments.filter(s => s.congestion_level === 'moderate').length;
          const heavy = predictions.segments.filter(s => s.congestion_level === 'heavy').length;

          trafficBar = (
            <div className="flex h-1.5 rounded-full overflow-hidden mt-2">
              {freeFlow > 0 && (
                <div className="bg-green-500" style={{ width: `${(freeFlow / total) * 100}%` }} />
              )}
              {moderate > 0 && (
                <div className="bg-yellow-500" style={{ width: `${(moderate / total) * 100}%` }} />
              )}
              {heavy > 0 && (
                <div className="bg-red-500" style={{ width: `${(heavy / total) * 100}%` }} />
              )}
            </div>
          );
        }

        return (
          <button
            key={index}
            onClick={() => onRouteSelect(index)}
            className={`w-full text-left p-3 rounded-xl border-2 transition-all duration-200 ${
              isSelected
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-sm'
                : 'border-slate-200 dark:border-slate-600 hover:border-blue-300 dark:hover:border-blue-700 bg-white dark:bg-slate-700/50'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                isSelected
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-200 dark:bg-slate-600 text-slate-600 dark:text-slate-300'
              }`}>
                Route {index + 1}
              </span>
              {isSelected && (
                <span className="text-[10px] text-blue-500 font-semibold uppercase">Selected</span>
              )}
            </div>

            <div className="flex items-center gap-4 mt-2 text-sm">
              <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Route size={13} />
                <span className="font-medium">{route.distanceKm} km</span>
              </div>
              <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Clock size={13} />
                <span>{route.durationMin} min</span>
              </div>
              {hasPredictions && (
                <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold">
                  <TrendingUp size={13} />
                  <span>{Math.round(predictions.predicted_eta_minutes)} min</span>
                </div>
              )}
            </div>

            {trafficBar}
          </button>
        );
      })}
    </div>
  );
}
