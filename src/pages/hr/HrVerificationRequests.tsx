import React, { useMemo, useState } from 'react';
import { Check, Flag, MessageSquareWarning } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { useOfferTrust } from '../../store/offerTrustContext';
import { VerificationRequest } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';

export const HrVerificationRequests: React.FC = () => {
  const { isDemoMode, state, updateVerificationRequestStatus } = useOfferTrust();
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationRequest['status']>('all');
  const [selectedReq, setSelectedReq] = useState<VerificationRequest | null>(null);
  const [confirmOp, setConfirmOp] = useState<{
    req: VerificationRequest;
    nextStatus: VerificationRequest['status'];
  } | null>(null);

  const filtered = useMemo(() => {
    return state.verificationRequests.filter((r) =>
      statusFilter === 'all' ? true : r.status === statusFilter
    );
  }, [state.verificationRequests, statusFilter]);

  const liveSelected = useMemo(
    () => state.verificationRequests.find((r) => r.id === selectedReq?.id) ?? null,
    [state.verificationRequests, selectedReq]
  );

  const columns: ColumnDef<VerificationRequest>[] = [
    {
      key: 'id',
      header: 'Request',
      sortValue: (r) => r.id,
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.id}</p>
          <p className="text-xs text-slate-500">{r.offerId}</p>
        </div>
      ),
    },
    {
      key: 'candidate',
      header: 'Candidate & Issuer',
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
      key: 'priority',
      header: 'Priority',
      render: (r) => <Badge tone={r.priority === 'Urgent' ? 'rose' : 'slate'}>{r.priority}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge
          tone={
            r.status === 'verified' || r.status === 'matched_demo'
              ? 'emerald'
              : r.status === 'rejected' || r.status === 'flagged'
                ? 'rose'
                : 'amber'
          }
        >
          {r.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'requested',
      header: 'Requested',
      sortValue: (r) => r.requestedAt,
      render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.requestedAt)}</span>,
    },
  ];

  return (
    <DashboardShell
      role="hr"
      title="Verification Requests"
      subtitle="Review, clarify, or flag incoming verification requests across candidate pipelines."
    >
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search candidate, company, or request ID..."
        searchKeys={(r) => `${r.id} ${r.candidateName} ${r.companyName} ${r.roleTitle}`}
        onRowClick={(r) => setSelectedReq(r)}
        filterElement={
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | VerificationRequest['status'])
            }
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value={isDemoMode ? 'matched_demo' : 'verified'}>
              {isDemoMode ? 'Matched (Demo)' : 'Verified'}
            </option>
            <option value="clarification_needed">Clarification Needed</option>
            <option value={isDemoMode ? 'flagged' : 'rejected'}>
              {isDemoMode ? 'Flagged' : 'Rejected'}
            </option>
          </select>
        }
      />

      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelectedReq(null)}
        title={liveSelected ? `Verification Request ${liveSelected.id}` : ''}
        subtitle={liveSelected ? `${liveSelected.candidateName} · ${liveSelected.companyName}` : ''}
        footer={
          liveSelected && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<MessageSquareWarning className="h-4 w-4 text-amber-600" />}
                onClick={() =>
                  setConfirmOp({ req: liveSelected, nextStatus: 'clarification_needed' })
                }
              >
                Request Info
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Flag className="h-4 w-4 text-rose-600" />}
                onClick={() =>
                  setConfirmOp({
                    req: liveSelected,
                    nextStatus: isDemoMode ? 'flagged' : 'rejected',
                  })
                }
              >
                {isDemoMode ? 'Flag' : 'Reject'}
              </Button>
              <Button
                size="sm"
                leftIcon={<Check className="h-4 w-4" />}
                onClick={() =>
                  setConfirmOp({
                    req: liveSelected,
                    nextStatus: isDemoMode ? 'matched_demo' : 'verified',
                  })
                }
              >
                {isDemoMode ? 'Mark Matched (Demo)' : 'Mark Verified'}
              </Button>
            </div>
          )
        }
      >
        {liveSelected && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Request Notes</p>
              <p className="mt-1 text-sm text-slate-800">{liveSelected.notes}</p>
            </div>
            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500">Offer ID</span>
                <span className="font-mono font-medium text-slate-900">{liveSelected.offerId}</span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500">Passport Token</span>
                <span className="font-mono font-medium text-blue-700">
                  {liveSelected.passportToken}
                </span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500">Requested By</span>
                <span className="font-medium text-slate-900">
                  {liveSelected.requestedByHr} ({liveSelected.requestedByOrg})
                </span>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmOp)}
        onClose={() => setConfirmOp(null)}
        tone={
          confirmOp?.nextStatus === 'flagged' || confirmOp?.nextStatus === 'rejected'
            ? 'danger'
            : 'primary'
        }
        title={`Update ${confirmOp?.req.id} status?`}
        description={`Set verification request status to ${confirmOp?.nextStatus.replace('_', ' ')}.`}
        confirmLabel="Update Request"
        onConfirm={() => {
          if (!confirmOp) return;
          updateVerificationRequestStatus(confirmOp.req.id, confirmOp.nextStatus);
        }}
      />
    </DashboardShell>
  );
};
