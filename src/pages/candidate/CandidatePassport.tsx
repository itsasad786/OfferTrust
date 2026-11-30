import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge, VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { calculateAnnualTotalComp, formatCurrency, formatDateShort } from '../../utils/formatters';

export const CandidatePassport: React.FC = () => {
  const { isDemoMode, state, currentUser, pushToast } = useOfferTrust();
  const navigate = useWorkspaceNavigate();

  const candidateId = currentUser.role === 'candidate' ? currentUser.id : 'usr-cand-1';
  const myOffers = useMemo(
    () => state.offers.filter((o) => o.candidateId === candidateId),
    [state.offers, candidateId]
  );
  const [selectedId, setSelectedId] = useState<string>(myOffers[0]?.id ?? '');
  const [maskView, setMaskView] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeOffer = myOffers.find((o) => o.id === selectedId) ?? myOffers[0];
  const consent = state.consents[candidateId];

  if (!activeOffer) {
    return (
      <DashboardShell role="candidate" title="Offer Passport">
        <Card>
          <p className="text-sm text-slate-600">No offers found to generate an Offer Passport.</p>
        </Card>
      </DashboardShell>
    );
  }

  const passportPath =
    !isDemoMode && activeOffer.passportSignature
      ? `/verify/${activeOffer.passportToken}?sig=${encodeURIComponent(activeOffer.passportSignature)}`
      : `/verify/${activeOffer.passportToken}`;
  const verifyUrl = `${window.location.origin}${isDemoMode ? '/demo' : ''}${passportPath}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      pushToast({ title: 'Passport link copied', tone: 'success' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast({ title: 'Copy URL', description: verifyUrl, tone: 'info' });
    }
  };

  return (
    <DashboardShell
      role="candidate"
      title="Offer Passport"
      subtitle="Share a consent-controlled QR preview with recruiters without forwarding raw PDFs."
      actions={
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Lock className="h-4 w-4" />}
          onClick={() => navigate('/candidate/sharing')}
        >
          Manage Consent Rules
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader
              title="Select Offer"
              description="Choose which offer record to project onto your Offer Passport."
            />
            <div className="mt-4 space-y-2">
              {myOffers.map((offer) => (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => setSelectedId(offer.id)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    activeOffer.id === offer.id
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{offer.companyName}</span>
                    <VerificationBadge status={offer.verificationStatus} compact />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{offer.roleTitle}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    {offer.passportToken}
                  </p>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">Privacy Mask Preview</p>
                <p className="text-xs text-slate-500">Preview redacted mode locally</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                leftIcon={maskView ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                onClick={() => setMaskView((v) => !v)}
              >
                {maskView ? 'Unmask' : 'Mask'}
              </Button>
            </div>
          </Card>
        </div>

        {/* Passport Card */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-6 py-5 text-white">
              <div>
                <div className="flex items-center gap-2 text-xs text-blue-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {isDemoMode
                      ? 'OfferTrust Portable Passport (Demo Sandbox)'
                      : 'OfferTrust Signed Offer Passport'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-lg font-semibold">{activeOffer.passportToken}</p>
              </div>
              <VerificationBadge status={activeOffer.verificationStatus} />
            </div>

            <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-12">
              <div className="space-y-4 sm:col-span-7">
                <div>
                  <p className="text-xs text-slate-500">Candidate Holder</p>
                  <p className="text-base font-semibold text-slate-900">
                    {activeOffer.candidateName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Employer & Position</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {consent?.showEmployerAndRole ?? true
                      ? `${activeOffer.companyName} — ${activeOffer.roleTitle}`
                      : 'Redacted by Candidate Consent'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-sm">
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-500">Base Salary</span>
                    <span className="tabular-nums font-semibold text-slate-900">
                      {maskView || !consent?.showBaseSalary
                        ? '•••••• (Redacted)'
                        : formatCurrency(activeOffer.compensation.baseSalary)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-500">Annualized Total</span>
                    <span className="tabular-nums font-semibold text-blue-700">
                      {maskView || !consent?.showBaseSalary || !consent?.showBonusAndEquity
                        ? '•••••• (Redacted)'
                        : formatCurrency(calculateAnnualTotalComp(activeOffer.compensation))}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-500">Start Date</span>
                    <span className="font-medium text-slate-800">
                      {maskView || !consent?.showStartDates
                        ? 'Redacted'
                        : formatDateShort(activeOffer.startDate)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Badge tone="slate">Window: {consent?.linkExpiryDays ?? 30} days</Badge>
                  <Badge tone={consent?.requireEmailBeforeView ? 'amber' : 'blue'}>
                    {consent?.requireEmailBeforeView
                      ? 'Email Gate Active'
                      : isDemoMode
                        ? 'Open Sandbox Preview'
                        : 'Public Verification Link'}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center sm:col-span-5">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <QRCodeSVG
                    value={verifyUrl}
                    size={156}
                    bgColor="#FFFFFF"
                    fgColor="#0F172A"
                    level="M"
                  />
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  Recruiters scan or open this link to inspect consent-filtered terms.
                </p>
                <div className="mt-4 flex w-full flex-col gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    leftIcon={copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    onClick={copyLink}
                  >
                    {copied ? 'Link Copied' : 'Copy Verification Link'}
                  </Button>
                  <Button
                    size="sm"
                    className="w-full"
                    rightIcon={<ExternalLink className="h-4 w-4" />}
                    onClick={() => navigate(passportPath)}
                  >
                    Open Public QR Preview
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
};
