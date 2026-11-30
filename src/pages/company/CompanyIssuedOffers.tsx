import React, { useMemo, useState } from 'react';
import { Ban, FilePlus2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { OfferDetailDrawer } from '../../components/layout/OfferDetailDrawer';
import { Badge, VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { OfferRecord } from '../../types/domain';
import {
  calculateAnnualTotalComp,
  formatCurrency,
  formatDateShort,
  LIFECYCLE_STATUS_META,
} from '../../utils/formatters';

export const CompanyIssuedOffers: React.FC = () => {
  const { isDemoMode, state, currentUser, updateOfferLifecycle } = useOfferTrust();
  const navigate = useWorkspaceNavigate();
  const companyId = currentUser.organizationId ?? 'org-vanta';

  const [selected, setSelected] = useState<OfferRecord | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<OfferRecord | null>(null);

  const companyOffers = useMemo(
    () => state.offers.filter((o) => o.companyId === companyId),
    [state.offers, companyId]
  );

  const liveSelected = useMemo(
    () => state.offers.find((o) => o.id === selected?.id) ?? null,
    [state.offers, selected]
  );

  const columns: ColumnDef<OfferRecord>[] = [
    {
      key: 'candidate',
      header: 'Candidate & Role',
      sortValue: (r) => r.candidateName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.candidateName}</p>
          <p className="text-xs text-slate-500">
            {r.roleTitle} · <span className="font-mono">{r.id}</span>
          </p>
        </div>
      ),
    },
    {
      key: 'comp',
      header: 'Annualized Comp',
      align: 'right',
      sortValue: (r) => calculateAnnualTotalComp(r.compensation),
      render: (r) => (
        <span className="tabular-nums font-semibold text-slate-900">
          {formatCurrency(calculateAnnualTotalComp(r.compensation))}
        </span>
      ),
    },
    {
      key: 'verif',
      header: isDemoMode ? 'Sandbox Attestation' : 'Verification',
      render: (r) => <VerificationBadge status={r.verificationStatus} compact />,
    },
    {
      key: 'lifecycle',
      header: 'Candidate Status',
      render: (r) => {
        const meta = LIFECYCLE_STATUS_META[r.lifecycleStatus];
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: 'issued',
      header: 'Issued',
      sortValue: (r) => r.issuedAt,
      render: (r) => <span className="text-xs text-slate-500">{formatDateShort(r.issuedAt)}</span>,
    },
  ];

  return (
    <DashboardShell
      role="company"
      title="Issued Offers"
      subtitle="Manage structured offers issued by your organization."
      actions={
        <Button
          size="sm"
          leftIcon={<FilePlus2 className="h-4 w-4" />}
          onClick={() => navigate('/company/issue')}
        >
          Issue New Offer
        </Button>
      }
    >
      <DataTable
        data={companyOffers}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search candidate, role, or Offer ID..."
        searchKeys={(r) => `${r.candidateName} ${r.roleTitle} ${r.id} ${r.passportToken}`}
        onRowClick={(r) => setSelected(r)}
      />

      <OfferDetailDrawer
        offer={liveSelected}
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        footer={
          liveSelected &&
          liveSelected.lifecycleStatus !== 'revoked' && (
            <div className="flex justify-end">
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Ban className="h-4 w-4" />}
                onClick={() => setRevokeTarget(liveSelected)}
              >
                {isDemoMode ? 'Revoke Offer (Demo)' : 'Revoke Offer'}
              </Button>
            </div>
          )
        }
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        tone="danger"
        title={`Revoke offer ${revokeTarget?.id}?`}
        description="This marks the offer as revoked across the OfferTrust platform."
        confirmLabel="Revoke Offer"
        onConfirm={() => {
          if (revokeTarget) {
            updateOfferLifecycle(revokeTarget.id, 'revoked', 'Withdrawn by company administrator');
          }
        }}
      />
    </DashboardShell>
  );
};
