import React from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Download,
  FileText,
  Globe,
  Hash,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useOfferTrust } from '../../store/offerTrustContext';
import { OfferRecord } from '../../types/domain';
import {
  calculateAnnualTotalComp,
  formatCurrency,
  formatDateShort,
  formatDateTime,
  LIFECYCLE_STATUS_META,
  VERIFICATION_STATUS_META,
} from '../../utils/formatters';
import { Badge, VerificationBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';

interface OfferDetailDrawerProps {
  offer: OfferRecord | null;
  open: boolean;
  onClose: () => void;
  footer?: React.ReactNode;
  redactCompensation?: boolean;
}

export const OfferDetailDrawer: React.FC<OfferDetailDrawerProps> = ({
  offer,
  open,
  onClose,
  footer,
  redactCompensation = false,
}) => {
  const { isDemoMode, downloadOfferPdf } = useOfferTrust();

  if (!offer) return null;
  const totalComp = calculateAnnualTotalComp(offer.compensation);
  const lifecycleMeta = LIFECYCLE_STATUS_META[offer.lifecycleStatus];
  const verifMeta = VERIFICATION_STATUS_META[offer.verificationStatus];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`${offer.roleTitle}`}
      subtitle={`${offer.companyName} · ${offer.id} · ${offer.passportToken}`}
      footer={footer}
    >
      <div className="space-y-6">
        {/* Status summary */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <VerificationBadge status={offer.verificationStatus} />
            <Badge tone={lifecycleMeta.tone}>{lifecycleMeta.label}</Badge>
            <Badge tone="slate">
              {offer.source === 'company_issued' ? 'Issuer Direct' : 'Candidate PDF Upload'}
            </Badge>
            {offer.signatureValid !== undefined && (
              <Badge tone={offer.signatureValid ? 'emerald' : 'rose'}>
                <ShieldCheck className="h-3 w-3" />
                {offer.signatureValid ? 'Signed QR Valid' : 'Signature Mismatch'}
              </Badge>
            )}
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{verifMeta.description}</p>
        </div>

        {/* Anomaly Findings (Real Verification Engine) */}
        {offer.anomalyFindings && offer.anomalyFindings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              Automated Document & Duplicate Analysis ({offer.anomalyFindings.length})
            </p>
            <ul className="space-y-1.5 text-xs text-amber-900">
              {offer.anomalyFindings.map((f, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <Badge tone={f.severity === 'Critical' || f.severity === 'High' ? 'rose' : 'amber'}>
                    {f.severity}
                  </Badge>
                  <span>{f.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Advisory AI Analysis */}
        {offer.aiAdvisory && offer.aiAdvisory.configured && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-blue-900">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              AI Advisory Summary ({offer.aiAdvisory.provider}) — Non-authoritative
            </p>
            <p className="mt-1 text-slate-700 leading-relaxed">{offer.aiAdvisory.summary}</p>
          </div>
        )}

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200/80 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <User className="h-3.5 w-3.5" />
              <span>Candidate</span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-900">{offer.candidateName}</p>
            <p className="text-xs text-slate-500">{offer.candidateEmail}</p>
          </div>
          <div className="rounded-lg border border-slate-200/80 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              <span>Issuing Organization</span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-900">{offer.companyName}</p>
            <p className="text-xs text-slate-500">{offer.companyDomain}</p>
          </div>
          <div className="rounded-lg border border-slate-200/80 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              <span>Location & Mode</span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {offer.location} ({offer.workMode})
            </p>
            <p className="text-xs text-slate-500">
              {offer.department} · {offer.level}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200/80 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              <span>Offer Dates</span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-900">
              Start: {formatDateShort(offer.startDate)}
            </p>
            <p className="text-xs text-slate-500">Expires: {formatDateShort(offer.expiresAt)}</p>
          </div>
        </div>

        {/* Compensation Breakdown */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Compensation Structure
          </h4>
          {redactCompensation ? (
            <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-800">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                Exact compensation figures are redacted by candidate consent settings for this view.
              </span>
            </div>
          ) : (
            <div className="mt-2.5 rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
              <div className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="text-slate-600">Base Salary (Annual)</span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {formatCurrency(offer.compensation.baseSalary)}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="text-slate-600">Target Annual Bonus</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {formatCurrency(offer.compensation.annualBonus)}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="text-slate-600">
                  Equity Grant ({offer.compensation.equityVestingYears}-yr vest)
                </span>
                <span className="tabular-nums font-medium text-slate-800">
                  {formatCurrency(offer.compensation.equityTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="text-slate-600">Signing Bonus</span>
                <span className="tabular-nums font-medium text-slate-800">
                  {formatCurrency(offer.compensation.signingBonus)}
                </span>
              </div>
              <div className="flex items-center justify-between bg-slate-50/80 px-4 py-3 text-sm">
                <span className="font-semibold text-slate-900">Annualized Total Comp</span>
                <span className="tabular-nums font-semibold text-blue-700">
                  {formatCurrency(totalComp)} / yr
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Document & Hash */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {isDemoMode ? 'Document & Passport Fingerprint (Demo)' : 'Document & Cryptographic Fingerprint'}
          </h4>
          <div className="mt-2.5 space-y-2 rounded-xl border border-slate-200 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <FileText className="h-3.5 w-3.5" />
                Attached Document
              </span>
              <span className="font-medium text-slate-800">
                {offer.pdfFileName ?? 'Structured Digital Offer'}
                {offer.pdfFileSizeKb ? ` (${offer.pdfFileSizeKb} KB)` : ''}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Hash className="h-3.5 w-3.5" />
                SHA-256 Fingerprint
              </span>
              <span className="max-w-[240px] truncate font-mono text-[11px] text-slate-700">
                {offer.sha256Hash ?? offer.simulatedDocHash}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Globe className="h-3.5 w-3.5" />
                Passport Token
              </span>
              <span className="font-mono text-[11px] font-medium text-blue-700">
                {offer.passportToken}
              </span>
            </div>
            {!isDemoMode && offer.documentId && downloadOfferPdf && (
              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => downloadOfferPdf(offer.documentId!, offer.pdfFileName)}
                >
                  Download Private PDF
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Key Clauses */}
        {offer.clauses.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Key Offer Terms
            </h4>
            <ul className="mt-2.5 space-y-2">
              {offer.clauses.map((clause, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-700"
                >
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  <span>{clause}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Timeline */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Activity Timeline
          </h4>
          <div className="mt-3 space-y-3 border-l-2 border-slate-200 pl-4">
            {offer.timeline.map((evt) => (
              <div key={evt.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-600" />
                <p className="text-xs font-medium text-slate-900">{evt.action}</p>
                <p className="text-[11px] text-slate-500">
                  {evt.actor} · {formatDateTime(evt.timestamp)}
                </p>
                {evt.note && (
                  <p className="mt-1 rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                    {evt.note}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Drawer>
  );
};
