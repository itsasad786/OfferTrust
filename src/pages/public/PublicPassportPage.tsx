import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  EyeOff,
  FlaskConical,
  Hash,
  Lock,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { Badge, VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { apiRequest } from '../../services/apiClient';
import { useOfferTrust } from '../../store/offerTrustContext';
import { VerificationStatus } from '../../types/domain';
import { calculateAnnualTotalComp, formatCurrency, formatDateShort } from '../../utils/formatters';

interface LivePassportResponse {
  emailRequired: boolean;
  passportToken: string;
  offerCode?: string;
  signatureValid: boolean;
  passportSignature?: string;
  sha256Hash?: string;
  verificationStatus: VerificationStatus;
  lifecycleStatus?: string;
  candidateName?: string;
  companyName?: string | null;
  roleTitle?: string | null;
  baseSalary?: number | null;
  annualBonus?: number | null;
  equityTotal?: number | null;
  equityVestingYears?: number;
  signingBonus?: number | null;
  startDate?: string | null;
  expiresAt?: string | null;
  linkExpiryDays: number;
}

export const PublicPassportPage: React.FC = () => {
  const { passportId } = useParams<{ passportId: string }>();
  const [searchParams] = useSearchParams();
  const sig = searchParams.get('sig') ?? undefined;
  const { isDemoMode, state, recordPassportCheck } = useOfferTrust();
  const navigate = useWorkspaceNavigate();

  const [viewerEmail, setViewerEmail] = useState('');
  const [unlockedDemo, setUnlockedDemo] = useState(false);

  const [liveData, setLiveData] = useState<LivePassportResponse | null>(null);
  const [liveLoading, setLiveLoading] = useState(!isDemoMode);
  const [liveError, setLiveError] = useState('');

  useEffect(() => {
    if (isDemoMode || !passportId) return;
    let active = true;
    (async () => {
      setLiveLoading(true);
      setLiveError('');
      try {
        const qs = sig ? `?sig=${encodeURIComponent(sig)}` : '';
        const res = await apiRequest<LivePassportResponse>(
          `/api/passports/${encodeURIComponent(passportId)}/verify${qs}`
        );
        if (active) setLiveData(res);
      } catch (err) {
        if (active) {
          setLiveError(err instanceof Error ? err.message : 'Offer Passport not found.');
        }
      } finally {
        if (active) setLiveLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isDemoMode, passportId, sig]);

  const handleLiveUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passportId || !viewerEmail.trim()) return;
    setLiveError('');
    try {
      const res = await apiRequest<LivePassportResponse>(
        `/api/passports/${encodeURIComponent(passportId)}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ verifierEmail: viewerEmail.trim(), sig }),
        }
      );
      setLiveData(res);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Access denied.');
    }
  };

  // DEMO MODE VIEW — untouched behavior
  if (isDemoMode) {
    const offer =
      state.offers.find(
        (o) =>
          o.passportToken.toLowerCase() === (passportId ?? '').toLowerCase() || o.id === passportId
      ) ?? state.offers[0];

    const consent = state.consents[offer.candidateId];
    const needsEmailGate = consent?.requireEmailBeforeView && !unlockedDemo;

    const redacted = (value: string, allowed: boolean | undefined) =>
      allowed ? (
        <span className="font-semibold text-slate-900">{value}</span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
          <EyeOff className="h-3 w-3" />
          Redacted by Candidate Consent
        </span>
      );

    return (
      <div className="min-h-screen bg-slate-50">
        <div className="border-b border-slate-200 bg-slate-900 px-4 py-2 text-center text-xs text-slate-200">
          <span className="inline-flex items-center gap-1.5 font-medium text-blue-300">
            <FlaskConical className="h-3.5 w-3.5" />
            Demo Sandbox Passport Preview:
          </span>{' '}
          Simulated inspection view honoring live Candidate Sharing & Consent toggles.
        </div>

        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
            <Link to="/">
              <BrandLogo size="sm" />
            </Link>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                onClick={() => navigate(-1)}
              >
                Back
              </Button>
              <Button size="sm" onClick={() => navigate('/candidate/sharing')}>
                Edit Consent Rules
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
          {needsEmailGate ? (
            <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Lock className="h-5 w-5" />
              </div>
              <h1 className="mt-4 text-lg font-semibold text-slate-900">
                Candidate requires verifier email
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Enter a demo HR/verifier email to unlock this Offer Passport preview.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!viewerEmail.trim()) return;
                  setUnlockedDemo(true);
                  recordPassportCheck(offer.id, 'External Verifier (Demo)', viewerEmail.trim());
                }}
                className="mt-5 space-y-3"
              >
                <input
                  type="email"
                  required
                  value={viewerEmail}
                  onChange={(e) => setViewerEmail(e.target.value)}
                  placeholder="recruiter@company.com"
                  className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
                <Button type="submit" className="w-full">
                  Unlock Demo Passport View
                </Button>
              </form>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 bg-slate-900 px-6 py-5 text-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-blue-300">
                      <ShieldCheck className="h-4 w-4" />
                      <span>OfferTrust Offer Passport (Simulated Record)</span>
                    </div>
                    <h1 className="mt-1 font-mono text-lg font-semibold sm:text-xl">
                      {offer.passportToken}
                    </h1>
                  </div>
                  <VerificationBadge status={offer.verificationStatus} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
                <div className="space-y-6 md:col-span-8">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 p-4">
                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <User className="h-3.5 w-3.5" />
                        Candidate
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {offer.candidateName}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-4">
                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Building2 className="h-3.5 w-3.5" />
                        Employer & Role
                      </p>
                      <div className="mt-1 text-sm">
                        {redacted(
                          `${offer.companyName} — ${offer.roleTitle}`,
                          consent?.showEmployerAndRole ?? true
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-slate-600">Base Salary</span>
                      <span className="tabular-nums">
                        {redacted(formatCurrency(offer.compensation.baseSalary), consent?.showBaseSalary)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-slate-600">Bonus & Equity Grant</span>
                      <span className="tabular-nums">
                        {redacted(
                          `${formatCurrency(offer.compensation.annualBonus)} bonus · ${formatCurrency(
                            offer.compensation.equityTotal
                          )} equity`,
                          consent?.showBonusAndEquity
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-slate-600">Signing Bonus</span>
                      <span className="tabular-nums">
                        {redacted(
                          formatCurrency(offer.compensation.signingBonus),
                          consent?.showSigningBonus
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        Target Start Date
                      </span>
                      <span>
                        {redacted(formatDateShort(offer.startDate), consent?.showStartDates)}
                      </span>
                    </div>
                    {consent?.showBaseSalary && consent?.showBonusAndEquity && (
                      <div className="flex items-center justify-between bg-blue-50/40 px-4 py-3 text-sm">
                        <span className="font-semibold text-slate-900">Annualized Total Comp</span>
                        <span className="tabular-nums font-semibold text-blue-700">
                          {formatCurrency(calculateAnnualTotalComp(offer.compensation))} / yr
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <Hash className="h-3.5 w-3.5 text-slate-400" />
                      {offer.simulatedDocHash}
                    </span>
                    <Badge tone="slate">Link Window: {consent?.linkExpiryDays ?? 30} days</Badge>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-5 text-center md:col-span-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      QR Passport Code
                    </p>
                    <div className="mt-4 inline-flex rounded-xl border border-slate-200 bg-white p-3">
                      <QRCodeSVG
                        value={window.location.href}
                        size={140}
                        bgColor="#FFFFFF"
                        fgColor="#0F172A"
                        level="M"
                      />
                    </div>
                    <p className="mt-3 text-xs text-slate-500">
                      This QR code encodes the sandbox preview URL for{' '}
                      <span className="font-mono text-slate-700">{offer.passportToken}</span>.
                    </p>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-5 w-full"
                    onClick={() =>
                      recordPassportCheck(offer.id, 'External Sandbox Viewer', 'Demo Verifier')
                    }
                  >
                    Log Simulated Check
                  </Button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // LIVE DATABASE-BACKED SIGNED PASSPORT VIEW
  const liveRedacted = (value: string | null) =>
    value !== null ? (
      <span className="font-semibold text-slate-900">{value}</span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
        <EyeOff className="h-3 w-3" />
        Redacted by Candidate Consent
      </span>
    );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <BrandLogo size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              onClick={() => navigate(-1)}
            >
              Back
            </Button>
            <Button size="sm" onClick={() => navigate('/auth/login')}>
              Workspace Sign In
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        {liveLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <SkeletonBlock className="h-8 w-64" />
            <SkeletonBlock className="h-32 w-full" />
            <SkeletonBlock className="h-24 w-full" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {liveError && !liveData ? (
              <motion.div
                key="passport-error"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs"
              >
                <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
                <h1 className="mt-3 text-lg font-semibold text-slate-900">Passport Access Error</h1>
                <p className="mt-1 text-sm text-slate-600">{liveError}</p>
              </motion.div>
            ) : liveData?.emailRequired ? (
              <motion.div
                key="passport-gate"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs"
              >
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Lock className="h-5 w-5" />
                </div>
                <h1 className="mt-4 text-lg font-semibold text-slate-900">
                  Verifier Email Required
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  The candidate requires your work email before revealing consented offer terms.
                </p>
                <form onSubmit={handleLiveUnlock} className="mt-5 space-y-3">
                  <input
                    type="email"
                    required
                    value={viewerEmail}
                    onChange={(e) => setViewerEmail(e.target.value)}
                    placeholder="recruiter@company.com"
                    className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {liveError && <p className="text-xs text-rose-600">{liveError}</p>}
                  <Button type="submit" className="w-full">
                    Verify & View Consented Terms
                  </Button>
                </form>
              </motion.div>
            ) : liveData ? (
              <motion.div
                key="passport-card"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
            <div className="border-b border-slate-200 bg-slate-900 px-6 py-5 text-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-blue-300">
                    <ShieldCheck className="h-4 w-4" />
                    <span>OfferTrust Cryptographically Signed Passport</span>
                  </div>
                  <h1 className="mt-1 font-mono text-lg font-semibold sm:text-xl">
                    {liveData.passportToken}
                  </h1>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={liveData.signatureValid ? 'emerald' : 'rose'}>
                    {liveData.signatureValid ? 'HMAC Signature Valid' : 'Signature Tampered'}
                  </Badge>
                  <VerificationBadge status={liveData.verificationStatus} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
              <div className="space-y-6 md:col-span-8">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <User className="h-3.5 w-3.5" />
                      Candidate
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {liveData.candidateName}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Building2 className="h-3.5 w-3.5" />
                      Employer & Role
                    </p>
                    <div className="mt-1 text-sm">
                      {liveRedacted(
                        liveData.companyName && liveData.roleTitle
                          ? `${liveData.companyName} — ${liveData.roleTitle}`
                          : null
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-600">Base Salary</span>
                    <span className="tabular-nums">
                      {liveRedacted(
                        liveData.baseSalary !== null && liveData.baseSalary !== undefined
                          ? formatCurrency(liveData.baseSalary)
                          : null
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-600">Bonus & Equity Grant</span>
                    <span className="tabular-nums">
                      {liveRedacted(
                        liveData.annualBonus !== null &&
                          liveData.annualBonus !== undefined &&
                          liveData.equityTotal !== null &&
                          liveData.equityTotal !== undefined
                          ? `${formatCurrency(liveData.annualBonus)} bonus · ${formatCurrency(
                              liveData.equityTotal
                            )} equity`
                          : null
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-slate-600">Signing Bonus</span>
                    <span className="tabular-nums">
                      {liveRedacted(
                        liveData.signingBonus !== null && liveData.signingBonus !== undefined
                          ? formatCurrency(liveData.signingBonus)
                          : null
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Target Start Date
                    </span>
                    <span>
                      {liveRedacted(liveData.startDate ? formatDateShort(liveData.startDate) : null)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-mono truncate max-w-xs">
                    <Hash className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {liveData.sha256Hash}
                  </span>
                  <Badge tone="slate">Link Window: {liveData.linkExpiryDays} days</Badge>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/60 p-5 text-center md:col-span-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Signed QR Code
                </p>
                <div className="mt-4 inline-flex rounded-xl border border-slate-200 bg-white p-3">
                  <QRCodeSVG
                    value={window.location.href}
                    size={140}
                    bgColor="#FFFFFF"
                    fgColor="#0F172A"
                    level="M"
                  />
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  Confidential PDFs are never exposed on public endpoints.
                </p>
              </div>
            </div>
          </motion.div>
            ) : null}
          </AnimatePresence>
        )}
      </main>
    </div>
  );
};
