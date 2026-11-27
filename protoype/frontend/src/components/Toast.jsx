import React from 'react';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

export default function Toast({ id, message, type = 'error', onDismiss }) {
  const styles = {
    success: {
      bg: 'bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800',
      text: 'text-green-800 dark:text-green-300',
      icon: <CheckCircle size={16} className="text-green-500" />,
    },
    error: {
      bg: 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800',
      text: 'text-red-800 dark:text-red-300',
      icon: <AlertCircle size={16} className="text-red-500" />,
    },
    info: {
      bg: 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800',
      text: 'text-blue-800 dark:text-blue-300',
      icon: <Info size={16} className="text-blue-500" />,
    },
  };

  const s = styles[type] || styles.error;

  return (
    <div
      className={`animate-slide-in flex items-center gap-2 px-4 py-2.5 rounded-lg border shadow-lg max-w-sm ${s.bg}`}
    >
      {s.icon}
      <span className={`text-sm font-medium flex-1 ${s.text}`}>{message}</span>
      <button
        onClick={() => onDismiss(id)}
        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
      >
        <X size={14} />
      </button>
    </div>
  );
}
