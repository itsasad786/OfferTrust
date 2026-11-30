import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const BrandLogo: React.FC<{ size?: 'sm' | 'md'; showTagline?: boolean }> = ({
  size = 'md',
  showTagline = false,
}) => {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs ${
          size === 'sm' ? 'h-8 w-8' : 'h-9 w-9'
        }`}
      >
        <ShieldCheck className={size === 'sm' ? 'h-4 w-4 text-blue-400' : 'h-5 w-5 text-blue-400'} />
      </div>
      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-semibold tracking-tight text-slate-900 ${
              size === 'sm' ? 'text-sm' : 'text-base'
            }`}
          >
            OfferTrust
          </span>
        </div>
        {showTagline && (
          <p className="text-[11px] font-medium text-slate-500">
            Trust Every Offer. Verify Every Claim.
          </p>
        )}
      </div>
    </div>
  );
};
