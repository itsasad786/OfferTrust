import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200/75 ${className}`} />
);

export const SkeletonDashboard: React.FC = () => (
  <div className="mx-auto max-w-6xl space-y-6">
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <SkeletonBlock className="h-6 w-52" />
        <SkeletonBlock className="h-4 w-80" />
      </div>
      <SkeletonBlock className="h-9 w-32" />
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="h-8 w-16" />
          <SkeletonBlock className="h-3 w-36" />
        </div>
      ))}
    </div>
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
      <SkeletonBlock className="h-5 w-40" />
      <SkeletonBlock className="h-12 w-full" />
      <SkeletonBlock className="h-12 w-full" />
      <SkeletonBlock className="h-12 w-full" />
    </div>
  </div>
);
