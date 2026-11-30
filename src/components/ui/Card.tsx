import React from 'react';
import { motion } from 'framer-motion';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}> = ({ children, className = '', padding = 'md', interactive = false }) => {
  const padClass =
    padding === 'none'
      ? ''
      : padding === 'sm'
        ? 'p-4'
        : padding === 'lg'
          ? 'p-6 sm:p-7'
          : 'p-5';
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={interactive ? { y: -2 } : undefined}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={`rounded-xl border border-slate-200/90 bg-white shadow-2xs transition-shadow duration-200 ${
        interactive ? 'hover:border-slate-300 hover:shadow-sm' : ''
      } ${padClass} ${className}`}
    >
      {children}
    </motion.div>
  );
};

export const CardHeader: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, description, action, className = '' }) => (
  <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
    <div>
      <h3 className="text-sm font-semibold tracking-tight text-slate-900 sm:text-base">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{description}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  trend?: string;
  trendTone?: 'positive' | 'negative' | 'neutral';
  icon?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}> = ({ label, value, subtext, trend, trendTone = 'neutral', icon, active = false, onClick }) => {
  const trendColor =
    trendTone === 'positive'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200/60'
      : trendTone === 'negative'
        ? 'text-rose-700 bg-rose-50 border-rose-200/60'
        : 'text-slate-600 bg-slate-100 border-slate-200/60';

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.99 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className={`group w-full cursor-pointer rounded-xl border p-4 text-left transition-all duration-150 sm:p-5 ${
          active
            ? 'border-blue-500 bg-blue-50/30 ring-2 ring-blue-500/15'
            : 'border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">{label}</span>
          {icon && (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/70 bg-slate-50 text-slate-600 transition-colors group-hover:border-blue-200 group-hover:bg-blue-50 group-hover:text-blue-600">
              {icon}
            </span>
          )}
        </div>
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
            {value}
          </span>
          {trend && (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${trendColor}`}
            >
              {trend}
            </span>
          )}
        </div>
        {subtext && <p className="mt-1.5 text-xs text-slate-500">{subtext}</p>}
      </motion.button>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="group w-full rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/70 bg-slate-50 text-slate-600">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
          {value}
        </span>
        {trend && (
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${trendColor}`}
          >
            {trend}
          </span>
        )}
      </div>
      {subtext && <p className="mt-1.5 text-xs text-slate-500">{subtext}</p>}
    </motion.div>
  );
};
