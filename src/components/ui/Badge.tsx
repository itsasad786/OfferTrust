import React from 'react';
import { VerificationStatus } from '../../types/domain';
import { VERIFICATION_STATUS_META } from '../../utils/formatters';

export type BadgeTone = 'slate' | 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo';

const TONE_CLASSES: Record<BadgeTone, string> = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200/80',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  amber: 'bg-amber-50 text-amber-800 border-amber-200/80',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/80',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}> = ({ children, tone = 'slate', dot = false, className = '' }) => {
  const dotColor =
    tone === 'emerald'
      ? 'bg-emerald-500'
      : tone === 'blue'
        ? 'bg-blue-500'
        : tone === 'amber'
          ? 'bg-amber-500'
          : tone === 'rose'
            ? 'bg-rose-500'
            : tone === 'indigo'
              ? 'bg-indigo-500'
              : 'bg-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  );
};

export const VerificationBadge: React.FC<{
  status: VerificationStatus;
  compact?: boolean;
}> = ({ status, compact = false }) => {
  const meta = VERIFICATION_STATUS_META[status];
  return (
    <Badge tone={meta.tone} dot>
      {compact ? meta.shortLabel : meta.label}
    </Badge>
  );
};
