import React, { useMemo, useState } from 'react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { OfferDetailDrawer } from '../../components/layout/OfferDetailDrawer';
import { Badge, VerificationBadge } from '../../components/ui/Badge';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useOfferTrust } from '../../store/offerTrustStore';
import { OfferRecord } from '../../types/domain';
import { LIFECYCLE_STATUS_META } from '../../utils/formatters';

export const CompanyCandidates: React.FC = () => {
  const { state, currentUser } = useOfferTrust();
  const companyId = currentUser.organizationId ?? 'org-vanta';
  const [selected, setSelected] = useState<OfferRecord | null>(null);

  const rows = useMemo(
    () => state.offers.filter((o) => o.companyId === companyId),
    [state.offers, companyId]
  );

  const columns: ColumnDef<OfferRecord>[] = [
    {
      key: 'name',
      header: 'Candidate',
      sortValue: (r) => r.candidateName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.candidateName}</p>
          <p className="text-xs text-slate-500">{r.candidateEmail}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Target Role',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.roleTitle}</p>
          <p className="text-xs text-slate-500">
            {r.department} · {r.level}
          </p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {r.location} ({r.workMode})
        </span>
      ),
    },
    {
      key: 'verif',
      header: 'Verification',
      render: (r) => <VerificationBadge status={r.verificationStatus} compact />,
    },
    {
      key: 'decision',
      header: 'Status',
      render: (r) => {
        const meta = LIFECYCLE_STATUS_META[r.lifecycleStatus];
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
  ];

  return (
    <DashboardShell
      role="company"
      title="Candidates"
      subtitle="Candidate directory tied to offers issued or submitted under your organization."
    >
      <DataTable
        data={rows}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search candidate name, email, or role..."
        searchKeys={(r) => `${r.candidateName} ${r.candidateEmail} ${r.roleTitle}`}
        onRowClick={(r) => setSelected(r)}
      />
      <OfferDetailDrawer
        offer={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
      />
    </DashboardShell>
  );
};
