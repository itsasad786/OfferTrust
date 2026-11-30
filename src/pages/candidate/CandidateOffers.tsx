import React, { useMemo, useState } from 'react';
import { Check, QrCode, Upload, XCircle } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { OfferDetailDrawer } from '../../components/layout/OfferDetailDrawer';
import { Badge, VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { OfferLifecycleStatus, OfferRecord, VerificationStatus } from '../../types/domain';
import {
  calculateAnnualTotalComp,
  formatCurrency,
  formatDateShort,
  LIFECYCLE_STATUS_META,
} from '../../utils/formatters';

export const CandidateOffers: React.FC = () => {
  const { isDemoMode, state, currentUser, updateOfferLifecycle } = useOfferTrust();
  const navigate = useWorkspaceNavigate();
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    offer: OfferRecord;
    nextStatus: OfferLifecycleStatus;
  } | null>(null);

  const candidateId = currentUser.role === 'candidate' ? currentUser.id : 'usr-cand-1';
  const myOffers = useMemo(() => {
    return state.offers.filter((o) => {
      if (o.candidateId !== candidateId) return false;
      if (statusFilter !== 'all' && o.verificationStatus !== statusFilter) return false;
      return true;
    });
  }, [state.offers, candidateId, statusFilter]);

  const liveSelected = useMemo(
    () => state.offers.find((o) => o.id === selectedOffer?.id) ?? null,
    [state.offers, selectedOffer]
  );

  const columns: ColumnDef<OfferRecord>[] = [
    {
      key: 'company',
      header: 'Employer & Role',
      sortValue: (r) => r.companyName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.companyName}</p>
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
        <div className="tabular-nums">
          <p className="font-semibold text-slate-900">
            {formatCurrency(calculateAnnualTotalComp(r.compensation))}
          </p>
          <p className="text-xs text-slate-500">
            Base {formatCurrency(r.compensation.baseSalary)}
          </p>
        </div>
      ),
    },
    {
      key: 'verification',
      header: isDemoMode ? 'Sandbox Status' : 'Verification',
      sortValue: (r) => r.verificationStatus,
      render: (r) => <VerificationBadge status={r.verificationStatus} compact />,
    },
    {
      key: 'lifecycle',
      header: 'Decision',
      sortValue: (r) => r.lifecycleStatus,
      render: (r) => {
        const meta = LIFECYCLE_STATUS_META[r.lifecycleStatus];
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: 'expires',
      header: 'Deadline',
      sortValue: (r) => r.expiresAt,
      render: (r) => <span className="text-xs text-slate-600">{formatDateShort(r.expiresAt)}</span>,
    },
  ];

  return (
    <DashboardShell
      role="candidate"
      title="My Offers"
      subtitle="Compare received and uploaded offers, inspect clauses, and update offer decisions."
      actions={
        <Button
          size="sm"
          leftIcon={<Upload className="h-4 w-4" />}
          onClick={() => navigate('/candidate/upload')}
        >
          Upload Offer PDF
        </Button>
      }
    >
      <DataTable
        data={myOffers}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search company, role, or Offer ID..."
        searchKeys={(r) => `${r.companyName} ${r.roleTitle} ${r.id} ${r.passportToken}`}
        onRowClick={(r) => setSelectedOffer(r)}
        filterElement={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | VerificationStatus)}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Verification States</option>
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
              </>
            )}
          </select>
        }
      />

      <OfferDetailDrawer
        offer={liveSelected}
        open={Boolean(liveSelected)}
        onClose={() => setSelectedOffer(null)}
        footer={
          liveSelected && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<QrCode className="h-4 w-4" />}
                onClick={() => {
                  setSelectedOffer(null);
                  navigate(`/verify/${liveSelected.passportToken}`);
                }}
              >
                Open QR Preview
              </Button>
              <div className="flex flex-wrap gap-2">
                {liveSelected.lifecycleStatus === 'active' && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<XCircle className="h-4 w-4 text-rose-600" />}
                      onClick={() =>
                        setConfirmAction({ offer: liveSelected, nextStatus: 'declined' })
                      }
                    >
                      Decline
                    </Button>
                    <Button
                      size="sm"
                      leftIcon={<Check className="h-4 w-4" />}
                      onClick={() =>
                        setConfirmAction({ offer: liveSelected, nextStatus: 'accepted' })
                      }
                    >
                      Accept Offer
                    </Button>
                  </>
                )}
              </div>
            </div>
          )
        }
      />

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        tone={confirmAction?.nextStatus === 'declined' ? 'danger' : 'primary'}
        title={
          confirmAction?.nextStatus === 'accepted'
            ? `Accept ${confirmAction?.offer.companyName} offer?`
            : `Decline ${confirmAction?.offer.companyName} offer?`
        }
        description={
          confirmAction?.nextStatus === 'accepted'
            ? `This will record your acceptance of ${confirmAction?.offer.id} in the audit log.`
            : `This will mark ${confirmAction?.offer.id} as declined in your offer portfolio.`
        }
        confirmLabel={confirmAction?.nextStatus === 'accepted' ? 'Confirm Acceptance' : 'Decline Offer'}
        onConfirm={() => {
          if (!confirmAction) return;
          updateOfferLifecycle(confirmAction.offer.id, confirmAction.nextStatus);
        }}
      />
    </DashboardShell>
  );
};
