import React, { useMemo, useState } from 'react';
import { EyeOff, Send, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { OfferDetailDrawer } from '../../components/layout/OfferDetailDrawer';
import { Badge, VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useOfferTrust } from '../../store/offerTrustContext';
import { OfferRecord } from '../../types/domain';
import { formatCurrency } from '../../utils/formatters';

export const HrCandidateSearch: React.FC = () => {
  const { isDemoMode, state, createVerificationRequest, recordPassportCheck, currentUser } =
    useOfferTrust();
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);

  const searchableOffers = useMemo(() => {
    return state.offers.filter((offer) => {
      const consent = state.consents[offer.candidateId];
      return consent?.allowHrDirectorySearch ?? true;
    });
  }, [state.offers, state.consents]);

  const selectedConsent = selectedOffer ? state.consents[selectedOffer.candidateId] : undefined;

  const columns: ColumnDef<OfferRecord>[] = [
    {
      key: 'candidate',
      header: 'Candidate',
      sortValue: (r) => r.candidateName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.candidateName}</p>
          <p className="font-mono text-xs text-slate-500">{r.passportToken}</p>
        </div>
      ),
    },
    {
      key: 'offer',
      header: 'Claimed Offer',
      sortValue: (r) => r.companyName,
      render: (r) => {
        const consent = state.consents[r.candidateId];
        if (consent && !consent.showEmployerAndRole) {
          return (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <EyeOff className="h-3.5 w-3.5" /> Redacted by Candidate
            </span>
          );
        }
        return (
          <div>
            <p className="font-medium text-slate-900">{r.companyName}</p>
            <p className="text-xs text-slate-500">{r.roleTitle}</p>
          </div>
        );
      },
    },
    {
      key: 'base',
      header: 'Consented Base',
      align: 'right',
      render: (r) => {
        const consent = state.consents[r.candidateId];
        if (consent && !consent.showBaseSalary) {
          return <Badge tone="slate">Redacted</Badge>;
        }
        return (
          <span className="tabular-nums font-medium text-slate-900">
            {formatCurrency(r.compensation.baseSalary)}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: isDemoMode ? 'Sandbox Status' : 'Verification',
      render: (r) => <VerificationBadge status={r.verificationStatus} compact />,
    },
  ];

  return (
    <DashboardShell
      role="hr"
      title="Candidate Search"
      subtitle="Look up candidates who enabled HR directory discovery and view consent-filtered offer summaries."
    >
      <DataTable
        data={searchableOffers}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search candidate name, Passport token, or company..."
        searchKeys={(r) => `${r.candidateName} ${r.passportToken} ${r.companyName} ${r.roleTitle}`}
        onRowClick={(r) => {
          setSelectedOffer(r);
          recordPassportCheck(r.id, currentUser.organizationName ?? 'HR Team', currentUser.name);
        }}
      />

      <OfferDetailDrawer
        offer={selectedOffer}
        open={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        redactCompensation={selectedConsent ? !selectedConsent.showBaseSalary : false}
        footer={
          selectedOffer && (
            <div className="flex flex-wrap justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                {isDemoMode ? 'Consent-gated sandbox inspection' : 'Consent-gated inspection'}
              </span>
              <Button
                size="sm"
                leftIcon={<Send className="h-3.5 w-3.5" />}
                onClick={async () => {
                  await createVerificationRequest({
                    offerId: selectedOffer.id,
                    priority: 'Standard',
                    notes: 'Initiated from HR Candidate Search.',
                  });
                  setSelectedOffer(null);
                }}
              >
                Request Verification Check
              </Button>
            </div>
          )
        }
      />
    </DashboardShell>
  );
};
