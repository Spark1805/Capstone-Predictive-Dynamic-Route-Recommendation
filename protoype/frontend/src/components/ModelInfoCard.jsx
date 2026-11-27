import React, { useEffect, useState } from 'react';
import { Brain, Database, BarChart3, Calendar, Cpu, Layers } from 'lucide-react';
import { fetchModelInfo } from '../utils/api';

export default function ModelInfoCard({ darkMode }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModelInfo()
      .then(data => setInfo(data))
      .catch(err => console.error('Failed to fetch model info:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="animate-pulse space-y-2">
        <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-3/4" />
        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/2" />
        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-2/3" />
      </div>
    );
  }

  if (!info) {
    return (
      <div className="text-sm text-slate-500 dark:text-slate-400 italic">
        Model info unavailable. Start the backend server.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
        Model Information
      </h3>

      {/* Model Name */}
      <div className="flex items-start gap-2">
        <Brain size={16} className="text-indigo-500 mt-0.5 shrink-0" />
        <div>
          <div className="font-semibold text-sm">{info.model_name}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{info.architecture}</div>
        </div>
      </div>

      {/* Metrics (whatever the backend reports) */}
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(info.metrics || {}).slice(0, 3).map(([label, value], i) => (
          <div key={label} className={`rounded-lg p-2 text-center ${['bg-blue-50 dark:bg-blue-900/20','bg-purple-50 dark:bg-purple-900/20','bg-green-50 dark:bg-green-900/20'][i]}`}>
            <div className="text-base font-bold text-slate-700 dark:text-slate-200">{value}</div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{label}</div>
          </div>
        ))}
      </div>

      {/* Datasets */}
      <div>
        <div className="flex items-center gap-1 mb-1.5">
          <Database size={12} className="text-slate-400" />
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Datasets</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {info.datasets?.map((ds, i) => (
            <span
              key={i}
              className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
            >
              {ds}
            </span>
          ))}
        </div>
      </div>

      {/* Features */}
      <div>
        <div className="flex items-center gap-1 mb-1.5">
          <Layers size={12} className="text-slate-400" />
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Features</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {info.features?.map((f, i) => (
            <span
              key={i}
              className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400"
            >
              {f}
            </span>
          ))}
        </div>
      </div>

      {info.notes && (
        <div className="text-[11px] leading-snug rounded-lg p-2 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300">
          {info.notes}
        </div>
      )}

      {/* Training info */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1">
          <Cpu size={11} />
          <span>{info.training_epochs} epochs</span>
        </div>
        <div className="flex items-center gap-1">
          <Calendar size={11} />
          <span>Updated: {info.last_updated}</span>
        </div>
      </div>
    </div>
  );
}
