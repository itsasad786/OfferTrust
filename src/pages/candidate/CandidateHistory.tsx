import React, { useMemo } from 'react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useOfferTrust } from '../../store/offerTrustContext';
import { VerificationLog } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';

export const CandidateHistory: React.FC = () => {
  const { isDemoMode, state, currentUser } = useOfferTrust();
  const candidateId = currentUser.role === 'candidate' ? currentUser.id : 'usr-cand-1';

  const logs = useMemo(
    () => state.verificationLogs.filter((l) => l.candidateId === candidateId),
    [state.verificationLogs, candidateId]
  );

  const columns: ColumnDef<VerificationLog>[] = [
    {
      key: 'org',
      header: 'Verifier Organization',
      sortValue: (r) => r.verifierOrg,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.verifierOrg}</p>
          <p className="text-xs text-slate-500">{r.verifierName}</p>
        </div>
      ),
    },
    {
      key: 'offer',
      header: 'Offer / Token',
      render: (r) => (
        <div className="font-mono text-xs">
          <p className="text-slate-900">{r.offerId}</p>
          <p className="text-slate-400">{r.passportToken}</p>
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'Fields Accessed',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.scopeAccessed.map((s) => (
            <Badge key={s} tone="slate">
              {s}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (r) => (
        <Badge
          tone={
            r.outcome.includes('Match') || r.outcome.includes('Verified')
              ? 'emerald'
              : r.outcome.includes('Discrepancy') || r.outcome.includes('Rejected')
                ? 'rose'
                : 'amber'
          }
        >
          {r.outcome}
        </Badge>
      ),
    },
    {
      key: 'time',
      header: 'Timestamp',
      sortValue: (r) => r.checkedAt,
      render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.checkedAt)}</span>,
    },
  ];

  return (
    <DashboardShell
      role="candidate"
      title="Verification History"
      subtitle={
        isDemoMode
          ? 'Transparent log of every simulated passport inspection and field scope accessed.'
          : 'Audit log of every passport inspection, verifier identity, and field scope accessed.'
      }
    >
      <DataTable
        data={logs}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search organization, verifier, or token..."
        searchKeys={(r) => `${r.verifierOrg} ${r.verifierName} ${r.offerId} ${r.passportToken}`}
      />
    </DashboardShell>
  );
};
