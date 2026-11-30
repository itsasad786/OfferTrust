import React, { useState } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  hint?: string;
}

export const BarChartCard: React.FC<{
  data: BarDatum[];
  unitPrefix?: string;
  unitSuffix?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
}> = ({ data, unitPrefix = '', unitSuffix = '', primaryLabel = 'Primary', secondaryLabel }) => {
  const [hovered, setHovered] = useState<number | null>(null);
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
  );

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3 sm:gap-4 h-48 pt-6 pb-2 px-1">
        {data.map((item, idx) => {
          const pct = Math.max(6, Math.round((item.value / maxVal) * 100));
          const secPct =
            item.secondaryValue !== undefined
              ? Math.max(4, Math.round((item.secondaryValue / maxVal) * 100))
              : null;
          const isActive = hovered === idx;

          return (
            <div
              key={item.label}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2"
            >
              {isActive && (
                <div className="absolute -top-2 z-10 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-md">
                  {item.label}: {unitPrefix}
                  {item.value.toLocaleString()}
                  {unitSuffix}
                  {item.secondaryValue !== undefined &&
                    ` / ${unitPrefix}${item.secondaryValue.toLocaleString()}${unitSuffix}`}
                </div>
              )}
              <div className="flex h-full w-full items-end justify-center gap-1">
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full max-w-[32px] rounded-t-md transition-all duration-200 ${
                    isActive ? 'bg-blue-600' : 'bg-blue-500/85'
                  }`}
                />
                {secPct !== null && (
                  <div
                    style={{ height: `${secPct}%` }}
                    className={`w-full max-w-[24px] rounded-t-md transition-all duration-200 ${
                      isActive ? 'bg-slate-400' : 'bg-slate-200'
                    }`}
                  />
                )}
              </div>
              <span className="truncate max-w-full text-[11px] font-medium text-slate-500">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-blue-500" />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-300" />
            {secondaryLabel}
          </span>
        )}
      </div>
    </div>
  );
};

export const TrendLineSvg: React.FC<{
  points: { label: string; value: number }[];
  strokeColor?: string;
}> = ({ points, strokeColor = '#2563EB' }) => {
  if (points.length < 2) return null;
  const width = 460;
  const height = 140;
  const padX = 16;
  const padY = 16;
  const maxV = Math.max(...points.map((p) => p.value), 1);
  const minV = Math.min(...points.map((p) => p.value), 0);
  const span = Math.max(1, maxV - minV);

  const coords = points.map((p, i) => {
    const x = padX + (i / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((p.value - minV) / span) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${
    height - padY
  } Z`;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full overflow-visible">
        <defs>
          <linearGradient id="offerTrustArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.16" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#offerTrustArea)" />
        <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.25" strokeLinecap="round" />
        {coords.map((c) => (
          <circle
            key={c.label}
            cx={c.x}
            cy={c.y}
            r="3.5"
            fill="#FFFFFF"
            stroke={strokeColor}
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="mt-1 flex justify-between px-2 text-[11px] text-slate-400">
        {points.map((p) => (
          <span key={p.label}>{p.label}</span>
        ))}
      </div>
    </div>
  );
};
