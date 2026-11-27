import React, { useMemo } from 'react';
import {
  AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';

export default function SpeedChart({ predictions, darkMode }) {
  if (!predictions) return null;

  const segmentData = useMemo(() => {
    if (!predictions.segments) return [];
    let cumulativeDistance = 0;
    return predictions.segments.map((seg, i) => {
      cumulativeDistance += seg.distance_km || 0;
      return {
        segment: i + 1,
        distance: Math.round(cumulativeDistance * 10) / 10,
        speed: seg.predicted_speed_kmph,
        congestion: seg.congestion_level,
      };
    });
  }, [predictions]);

  const forecastData = useMemo(() => {
    return predictions.speed_forecast || [];
  }, [predictions]);

  const gridColor = darkMode ? '#334155' : '#e2e8f0';
  const textColor = darkMode ? '#94a3b8' : '#64748b';

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;
    return (
      <div className="bg-white dark:bg-slate-800 px-3 py-2 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 text-sm">
        {payload.map((p, i) => (
          <div key={i}>
            <span className="text-slate-500 dark:text-slate-400">{p.name}: </span>
            <span className="font-semibold" style={{ color: p.color }}>{p.value} km/h</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Speed Along Route */}
      {segmentData.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
            Speed Along Route
          </h4>
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={segmentData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="speedGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="distance"
                  tick={{ fontSize: 10, fill: textColor }}
                  label={{ value: 'Distance (km)', position: 'insideBottom', offset: -2, fontSize: 10, fill: textColor }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: textColor }}
                  domain={[0, 90]}
                />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine y={50} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: '50 km/h', fontSize: 9, fill: '#f59e0b' }} />
                <ReferenceLine y={25} stroke="#ef4444" strokeDasharray="3 3" label={{ value: '25 km/h', fontSize: 9, fill: '#ef4444' }} />
                <Area
                  type="monotone"
                  dataKey="speed"
                  name="Speed"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#speedGradient)"
                  dot={{ r: 2, fill: '#3b82f6' }}
                  activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Speed Forecast Over Time */}
      {forecastData.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
            Speed Forecast (Next Hour)
          </h4>
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 10, fill: textColor }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: textColor }}
                  domain={[0, 90]}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="speed"
                  name="Avg Speed"
                  stroke="#8b5cf6"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 1 }}
                  activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
