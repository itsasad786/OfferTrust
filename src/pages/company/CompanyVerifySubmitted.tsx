import React, { useMemo, useState } from 'react';
import { CheckCircle2, Flag } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { OfferDetailDrawer } from '../../components/layout/OfferDetailDrawer';
import { VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useOfferTrust } from '../../store/offerTrustContext';
import { OfferRecord } from '../../types/domain';
import { formatCurrency, formatDateShort } from '../../utils/formatters';

export const CompanyVerifySubmitted: React.FC = () => {
  const {
    isDemoMode,
    state,
    currentUser,
    confirmSubmittedOffer,
    updateOfferVerification,
    createFraudAlert,
  } = useOfferTrust();
  const companyId = currentUser.organizationId ?? state.organizations[0]?.id ?? '';

  const [selected, setSelected] = useState<OfferRecord | null>(null);
  const [confirmMode, setConfirmMode] = useState<'attest' | 'flag' | null>(null);

  const submittedOffers = useMemo(
    () =>
      state.offers.filter(
        (o) => o.source === 'candidate_uploaded' || o.companyId === companyId
      ),
    [state.offers, companyId]
  );

  const liveSelected = useMemo(
    () => state.offers.find((o) => o.id === selected?.id) ?? null,
    [state.offers, selected]
  );

  const columns: ColumnDef<OfferRecord>[] = [
    {
      key: 'candidate',
      header: 'Candidate & PDF',
      sortValue: (r) => r.candidateName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.candidateName}</p>
          <p className="text-xs text-slate-500">{r.pdfFileName ?? r.id}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Claimed Role',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.roleTitle}</p>
          <p className="text-xs text-slate-500">{r.companyName}</p>
        </div>
      ),
    },
    {
      key: 'base',
      header: 'Claimed Base',
      align: 'right',
      render: (r) => (
        <span className="tabular-nums font-medium text-slate-900">
          {formatCurrency(r.compensation.baseSalary)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <VerificationBadge status={r.verificationStatus} compact />,
    },
    {
      key: 'date',
      header: 'Submitted',
      render: (r) => <span className="text-xs text-slate-500">{formatDateShort(r.issuedAt)}</span>,
    },
  ];

  return (
    <DashboardShell
      role="company"
      title="Verify Submitted Offers"
      subtitle="Confirm candidate-uploaded PDF offers or flag mismatched compensation terms."
    >
      <DataTable
        data={submittedOffers}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search candidate, file name, or Offer ID..."
        searchKeys={(r) => `${r.candidateName} ${r.roleTitle} ${r.pdfFileName ?? ''} ${r.id}`}
        onRowClick={(r) => setSelected(r)}
      />

      <OfferDetailDrawer
        offer={liveSelected}
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        footer={
          liveSelected && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Flag className="h-4 w-4" />}
                onClick={() => setConfirmMode('flag')}
              >
                Flag Discrepancy
              </Button>
              <Button
                size="sm"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => setConfirmMode('attest')}
              >
                {isDemoMode ? 'Confirm Match (Demo)' : 'Confirm Offer Authentic'}
              </Button>
            </div>
          )
        }
      />

      <ConfirmDialog
        open={Boolean(confirmMode && liveSelected)}
        onClose={() => setConfirmMode(null)}
        tone={confirmMode === 'flag' ? 'danger' : 'primary'}
        title={
          confirmMode === 'attest'
            ? `Confirm ${liveSelected?.id} matches company records?`
            : `Flag discrepancy on ${liveSelected?.id}?`
        }
        description={
          confirmMode === 'attest'
            ? isDemoMode
              ? 'Updates status to Issuer Attested (Demo Data) and notifies the candidate.'
              : 'Marks the offer Verified after independent issuer confirmation and notifies the candidate.'
            : 'Marks the offer Rejected / Discrepancy Flagged and creates a Fraud Alert for TrustOps.'
        }
        confirmLabel={confirmMode === 'attest' ? 'Confirm Match' : 'Flag Discrepancy'}
        onConfirm={async () => {
          if (!liveSelected) return;
          if (!isDemoMode && confirmSubmittedOffer) {
            await confirmSubmittedOffer(
              liveSelected.id,
              confirmMode === 'attest' ? 'verify' : 'reject',
              confirmMode === 'attest'
                ? `Confirmed by ${currentUser.name} (${currentUser.organizationName ?? 'Company'}).`
                : `Flagged mismatch against issuing organization records by ${currentUser.name}.`
            );
            return;
          }

          if (confirmMode === 'attest') {
            await updateOfferVerification(
              liveSelected.id,
              'issuer_attested_demo',
              `Confirmed by ${currentUser.name} (${currentUser.organizationName ?? 'Company'}) in Demo Sandbox.`
            );
          } else {
            await createFraudAlert({
              offerId: liveSelected.id,
              severity: 'High',
              reason: 'Employer reported mismatch against internal HR offer ledger',
              claimedSummary: `${formatCurrency(liveSelected.compensation.baseSalary)} base`,
              referenceSummary: 'Did not match employer batch issuance records (Demo)',
            });
          }
        }}
      />
    </DashboardShell>
  );
};
