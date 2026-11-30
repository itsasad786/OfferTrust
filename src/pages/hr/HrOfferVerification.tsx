import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileSearch, ShieldAlert } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge, VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useOfferTrust } from '../../store/offerTrustContext';
import { formatCurrency, formatDateShort } from '../../utils/formatters';

export const HrOfferVerification: React.FC = () => {
  const {
    isDemoMode,
    state,
    updateOfferVerification,
    createVerificationRequest,
    createFraudAlert,
    recordPassportCheck,
    currentUser,
  } = useOfferTrust();

  const [lookupInput, setLookupInput] = useState(state.offers[0]?.passportToken ?? '');
  const [selectedId, setSelectedId] = useState(state.offers[0]?.id ?? '');
  const [confirmMatchOpen, setConfirmMatchOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [flagOpen, setFlagOpen] = useState(false);

  const selectedOffer = useMemo(() => {
    return (
      state.offers.find(
        (o) =>
          o.id === selectedId ||
          o.passportToken.toLowerCase() === lookupInput.trim().toLowerCase() ||
          o.id.toLowerCase() === lookupInput.trim().toLowerCase()
      ) ?? state.offers[0]
    );
  }, [state.offers, selectedId, lookupInput]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const match = state.offers.find(
      (o) =>
        o.passportToken.toLowerCase() === lookupInput.trim().toLowerCase() ||
        o.id.toLowerCase() === lookupInput.trim().toLowerCase()
    );
    if (match) {
      setSelectedId(match.id);
      recordPassportCheck(match.id, currentUser.organizationName ?? 'HR Team', currentUser.name);
    }
  };

  return (
    <DashboardShell
      role="hr"
      title="Offer Verification Workbench"
      subtitle={
        isDemoMode
          ? 'Inspect passport tokens, compare claimed terms against simulated records, or flag anomalies.'
          : 'Inspect signed passport tokens, review SHA-256 checks, and flag compensation anomalies.'
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Picker */}
        <Card className="lg:col-span-4">
          <CardHeader title="Lookup Passport or Offer" />
          <form onSubmit={handleLookup} className="mt-4 flex gap-2">
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="OT-PASS-8841-VNT"
              className="min-h-10 flex-1 rounded-lg border border-slate-200 px-3 font-mono text-xs focus:border-blue-500 focus:outline-none"
            />
            <Button type="submit" size="sm">
              Check
            </Button>
          </form>

          <div className="mt-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {isDemoMode ? 'Active Demo Records' : 'Offer Records'}
            </p>
            {state.offers.map((offer) => (
              <button
                key={offer.id}
                type="button"
                onClick={() => {
                  setSelectedId(offer.id);
                  setLookupInput(offer.passportToken);
                }}
                className={`w-full rounded-xl border p-3 text-left transition-colors ${
                  selectedOffer?.id === offer.id
                    ? 'border-blue-600 bg-blue-50/45'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{offer.candidateName}</span>
                  <VerificationBadge status={offer.verificationStatus} compact />
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-600">
                  {offer.companyName} · {offer.roleTitle}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {offer.passportToken}
                </p>
              </button>
            ))}
          </div>
        </Card>

        {/* Right Inspection Panel */}
        {selectedOffer && (
          <Card className="lg:col-span-8" padding="lg">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <FileSearch className="h-4 w-4 text-blue-600" />
                  <span className="font-mono text-xs font-semibold text-blue-700">
                    {selectedOffer.passportToken}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">
                  {selectedOffer.candidateName} — {selectedOffer.roleTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedOffer.companyName} ({selectedOffer.companyDomain}) ·{' '}
                  {selectedOffer.source === 'company_issued'
                    ? 'Direct Company Record'
                    : 'Candidate PDF Upload'}
                </p>
              </div>
              <VerificationBadge status={selectedOffer.verificationStatus} />
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Claimed Offer Terms
                </p>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Base Salary</dt>
                    <dd className="tabular-nums font-semibold text-slate-900">
                      {formatCurrency(selectedOffer.compensation.baseSalary)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Target Bonus</dt>
                    <dd className="tabular-nums font-medium text-slate-800">
                      {formatCurrency(selectedOffer.compensation.annualBonus)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">4-Yr Equity</dt>
                    <dd className="tabular-nums font-medium text-slate-800">
                      {formatCurrency(selectedOffer.compensation.equityTotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Start Date</dt>
                    <dd className="font-medium text-slate-800">
                      {formatDateShort(selectedOffer.startDate)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {isDemoMode ? 'Simulated Consistency Checks' : 'Integrity & Cryptographic Checks'}
                </p>
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Cryptographic QR</span>
                    <Badge tone={selectedOffer.signatureValid === false ? 'rose' : 'blue'}>
                      {isDemoMode
                        ? 'Demo Domain Matched'
                        : selectedOffer.signatureValid
                          ? 'HMAC Signature Valid'
                          : 'Unverified Signature'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">SHA-256 Hash</span>
                    <span className="font-mono text-[11px] text-slate-700">
                      {(selectedOffer.sha256Hash ?? selectedOffer.simulatedDocHash).slice(0, 18)}...
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Anomaly Flags</span>
                    <Badge
                      tone={
                        (selectedOffer.anomalyFindings?.length ?? 0) > 0 ? 'amber' : 'emerald'
                      }
                    >
                      {(selectedOffer.anomalyFindings?.length ?? 0) > 0
                        ? `${selectedOffer.anomalyFindings?.length} Flag(s)`
                        : 'No Structural Flags'}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>

            {flagOpen ? (
              <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="h-4 w-4" />
                  Raise Discrepancy / Fraud Alert
                </p>
                <textarea
                  rows={3}
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder="Describe the discrepancy (e.g. Base salary exceeds company L6 band by 25%)..."
                  className="mt-2.5 w-full rounded-lg border border-rose-200 bg-white p-3 text-xs focus:border-rose-500 focus:outline-none"
                />
                <div className="mt-3 flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setFlagOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={async () => {
                      if (!flagReason.trim()) return;
                      await createFraudAlert({
                        offerId: selectedOffer.id,
                        severity: 'High',
                        reason: flagReason.trim(),
                        claimedSummary: `${formatCurrency(
                          selectedOffer.compensation.baseSalary
                        )} base`,
                        referenceSummary: isDemoMode
                          ? 'Flagged by HR reviewer in Demo Sandbox'
                          : 'Flagged by HR reviewer during verification',
                      });
                      setFlagReason('');
                      setFlagOpen(false);
                    }}
                  >
                    Submit Fraud Alert
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                <Button
                  variant="outline"
                  leftIcon={<ShieldAlert className="h-4 w-4 text-rose-600" />}
                  onClick={() => setFlagOpen(true)}
                >
                  Flag Discrepancy
                </Button>
                <Button
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() => setConfirmMatchOpen(true)}
                >
                  {isDemoMode ? 'Record Simulated Match (Demo)' : 'Request Issuer Confirmation'}
                </Button>
              </div>
            )}
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={confirmMatchOpen}
        onClose={() => setConfirmMatchOpen(false)}
        title={
          isDemoMode
            ? 'Confirm Simulated Match (Demo)?'
            : `Request Issuer Confirmation for ${selectedOffer?.id}?`
        }
        description={
          isDemoMode
            ? `Mark ${selectedOffer?.id} as Simulated Match (Demo) in the OfferTrust sandbox ledger.`
            : `Create an official verification request for ${selectedOffer?.companyName} to confirm ${selectedOffer?.id}.`
        }
        confirmLabel={isDemoMode ? 'Record Match' : 'Send Request'}
        onConfirm={() => {
          if (!selectedOffer) return;
          if (isDemoMode) {
            updateOfferVerification(
              selectedOffer.id,
              'simulated_match_demo',
              `HR reviewer (${currentUser.name}) recorded a Simulated Match (Demo).`
            );
          } else {
            createVerificationRequest({
              offerId: selectedOffer.id,
              priority: 'Standard',
              notes: `Requested formal issuer confirmation from HR Verification Workbench.`,
            });
          }
        }}
      />
    </DashboardShell>
  );
};
