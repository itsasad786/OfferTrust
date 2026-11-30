import React, { useMemo, useState } from 'react';
import { CheckCircle2, Flag } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { OfferDetailDrawer } from '../../components/layout/OfferDetailDrawer';
import { VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useOfferTrust } from '../../store/offerTrustContext';
import { OfferRecord, VerificationStatus } from '../../types/domain';
import { calculateAnnualTotalComp, formatCurrency } from '../../utils/formatters';

export const AdminOfferVerification: React.FC = () => {
  const { isDemoMode, state, updateOfferVerification } = useOfferTrust();
  const [filter, setFilter] = useState<'all' | VerificationStatus>('all');
  const [selected, setSelected] = useState<OfferRecord | null>(null);
  const [confirmOp, setConfirmOp] = useState<{
    offer: OfferRecord;
    status: VerificationStatus;
  } | null>(null);

  const filtered = useMemo(
    () =>
      state.offers.filter((o) => (filter === 'all' ? true : o.verificationStatus === filter)),
    [state.offers, filter]
  );

  const liveSelected = useMemo(
    () => state.offers.find((o) => o.id === selected?.id) ?? null,
    [state.offers, selected]
  );

  const columns: ColumnDef<OfferRecord>[] = [
    {
      key: 'id',
      header: 'Offer & Passport',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.id}</p>
          <p className="font-mono text-[11px] text-slate-400">{r.passportToken}</p>
        </div>
      ),
    },
    {
      key: 'parties',
      header: 'Candidate / Issuer',
      sortValue: (r) => r.candidateName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.candidateName}</p>
          <p className="text-xs text-slate-500">
            {r.companyName} · {r.roleTitle}
          </p>
        </div>
      ),
    },
    {
      key: 'comp',
      header: 'Annualized Comp',
      align: 'right',
      render: (r) => (
        <span className="tabular-nums font-medium text-slate-900">
          {formatCurrency(calculateAnnualTotalComp(r.compensation))}
        </span>
      ),
    },
    {
      key: 'status',
      header: isDemoMode ? 'Sandbox Status' : 'Verification',
      render: (r) => <VerificationBadge status={r.verificationStatus} compact />,
    },
  ];

  return (
    <DashboardShell
      role="admin"
      title="Global Offer Verification"
      subtitle={
        isDemoMode
          ? 'TrustOps oversight across all offers and candidate uploads in the Demo Sandbox.'
          : 'TrustOps oversight across all issued offers, candidate uploads, and cryptographic checks.'
      }
    >
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search Offer ID, candidate, or company..."
        searchKeys={(r) => `${r.id} ${r.passportToken} ${r.candidateName} ${r.companyName}`}
        onRowClick={(r) => setSelected(r)}
        filterElement={
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | VerificationStatus)}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="Verified">Verified</option>
            <option value="Pending Verification">Pending Verification</option>
            <option value="Rejected">Rejected</option>
            <option value="Expired">Expired</option>
            {isDemoMode && (
              <>
                <option value="issuer_attested_demo">Issuer Attested (Demo)</option>
                <option value="simulated_match_demo">Simulated Match (Demo)</option>
                <option value="pending_employer_demo">Pending Confirmation (Demo)</option>
                <option value="discrepancy_flagged_demo">Discrepancy Flagged (Demo)</option>
                <option value="revoked_demo">Revoked (Demo)</option>
              </>
            )}
          </select>
        }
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
                onClick={() =>
                  setConfirmOp({
                    offer: liveSelected,
                    status: isDemoMode ? 'discrepancy_flagged_demo' : 'Rejected',
                  })
                }
              >
                Flag Discrepancy
              </Button>
              <Button
                size="sm"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() =>
                  setConfirmOp({
                    offer: liveSelected,
                    status: isDemoMode ? 'simulated_match_demo' : 'Verified',
                  })
                }
              >
                {isDemoMode ? 'Mark Simulated Match' : 'Approve Verified'}
              </Button>
            </div>
          )
        }
      />

      <ConfirmDialog
        open={Boolean(confirmOp)}
        onClose={() => setConfirmOp(null)}
        tone={
          confirmOp?.status === 'discrepancy_flagged_demo' || confirmOp?.status === 'Rejected'
            ? 'danger'
            : 'primary'
        }
        title={`Override verification state for ${confirmOp?.offer.id}?`}
        description="TrustOps override updates the offer verification status and writes an audit log entry."
        confirmLabel="Apply Override"
        onConfirm={() => {
          if (!confirmOp) return;
          updateOfferVerification(
            confirmOp.offer.id,
            confirmOp.status,
            `TrustOps admin override applied (${confirmOp.status}).`
          );
        }}
      />
    </DashboardShell>
  );
};
