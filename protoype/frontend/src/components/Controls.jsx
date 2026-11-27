import React from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { Clock, Zap, Loader2 } from 'lucide-react';

export default function Controls({
  departureTime,
  setDepartureTime,
  horizonMinutes,
  setHorizonMinutes,
  onPredict,
  loading,
  hasRoutes,
}) {
  const horizonOptions = [15, 30, 60];

  return (
    <div className="space-y-3">
      {/* Departure Time */}
      <div>
        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
          <Clock size={12} />
          Departure Time
        </label>
        <DatePicker
          selected={departureTime}
          onChange={(date) => setDepartureTime(date)}
          showTimeSelect
          timeIntervals={15}
          dateFormat="MMM d, yyyy h:mm aa"
          className="w-full py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
        />
      </div>

      {/* Prediction Horizon */}
      <div>
        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
          <Zap size={12} />
          Prediction Horizon
        </label>
        <div className="flex gap-2">
          {horizonOptions.map((h) => (
            <button
              key={h}
              onClick={() => setHorizonMinutes(h)}
              className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                horizonMinutes === h
                  ? 'bg-blue-500 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              {h} min
            </button>
          ))}
        </div>
      </div>

      {/* Predict Button */}
      <button
        onClick={onPredict}
        disabled={loading || !hasRoutes}
        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-semibold text-sm shadow-lg hover:shadow-xl hover:from-blue-600 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Predicting...
          </>
        ) : (
          <>
            <Zap size={16} />
            Predict Traffic
          </>
        )}
      </button>
    </div>
  );
}
