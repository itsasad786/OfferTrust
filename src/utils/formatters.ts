import {
  CompensationPackage,
  OfferLifecycleStatus,
  VerificationStatus,
} from '../types/domain';

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function calculateAnnualTotalComp(comp: CompensationPackage): number {
  const annualEquity = Math.round(comp.equityTotal / Math.max(1, comp.equityVestingYears));
  return comp.baseSalary + comp.annualBonus + annualEquity;
}

export function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; shortLabel: string; tone: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate'; description: string }
> = {
  Verified: {
    label: 'Verified',
    shortLabel: 'Verified',
    tone: 'emerald',
    description: 'Confirmed by the issuing organization or authorized TrustOps review.',
  },
  'Pending Verification': {
    label: 'Pending Verification',
    shortLabel: 'Pending Verification',
    tone: 'amber',
    description: 'Submitted for SHA-256 fingerprinting and awaiting independent employer confirmation.',
  },
  Rejected: {
    label: 'Rejected',
    shortLabel: 'Rejected',
    tone: 'rose',
    description: 'Rejected due to issuer discrepancy, revocation, or confirmed anomaly.',
  },
  Expired: {
    label: 'Expired',
    shortLabel: 'Expired',
    tone: 'slate',
    description: 'Offer acceptance or passport verification window has elapsed.',
  },
  issuer_attested_demo: {
    label: 'Issuer Attested (Demo Data)',
    shortLabel: 'Issuer Attested (Demo)',
    tone: 'emerald',
    description: 'Simulated employer issuance record inside the OfferTrust Demo Sandbox.',
  },
  simulated_match_demo: {
    label: 'Simulated Match (Demo)',
    shortLabel: 'Simulated Match (Demo)',
    tone: 'blue',
    description: 'Cross-checked against simulated organization records in this demo environment.',
  },
  pending_employer_demo: {
    label: 'Pending Employer Confirmation (Demo)',
    shortLabel: 'Pending Confirmation (Demo)',
    tone: 'amber',
    description: 'Candidate-submitted PDF awaiting simulated employer or HR review.',
  },
  discrepancy_flagged_demo: {
    label: 'Discrepancy Flagged (Demo)',
    shortLabel: 'Discrepancy Flagged (Demo)',
    tone: 'rose',
    description: 'Terms differ from reference records or triggered a simulated fraud check.',
  },
  revoked_demo: {
    label: 'Revoked (Demo)',
    shortLabel: 'Revoked (Demo)',
    tone: 'slate',
    description: 'Withdrawn or invalidated in the demo sandbox.',
  },
};

export const LIFECYCLE_STATUS_META: Record<
  OfferLifecycleStatus,
  { label: string; tone: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate' }
> = {
  active: { label: 'Active Offer', tone: 'blue' },
  accepted: { label: 'Accepted', tone: 'emerald' },
  declined: { label: 'Declined', tone: 'slate' },
  expired: { label: 'Expired', tone: 'amber' },
  under_review: { label: 'Under Review', tone: 'amber' },
  revoked: { label: 'Revoked', tone: 'rose' },
};

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${prefix}-${rand}`;
}

export function generateSimulatedHash(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `sim_sha256_${hex}8f2c91a4`;
}
