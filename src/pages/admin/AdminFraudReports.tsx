import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ShieldOff } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { useOfferTrust } from '../../store/offerTrustStore';
import { FraudAlert } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';

export const AdminFraudReports: React.FC = () => {
  const { state, escalateFraudAlert, dismissFraudAlert } = useOfferTrust();
  const [selected, setSelected] = useState<FraudAlert | null>(null);
  const [escalateTarget, setEscalateTarget] = useState<FraudAlert | null>(null);

  const liveSelected = useMemo(
    () => state.fraudAlerts.find((a) => a.id === selected?.id) ?? null,
    [state.fraudAlerts, selected]
  );

  const columns: ColumnDef<FraudAlert>[] = [
    {
      key: 'id',
      header: 'Report',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.id}</p>
          <p className="text-xs text-slate-500">{r.offerId}</p>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.candidateName}</p>
          <p className="text-xs text-slate-500">{r.companyName}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (r) => <p className="max-w-xs truncate text-xs text-slate-700">{r.reason}</p>,
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (r) => (
        <Badge tone={r.severity === 'Critical' || r.severity === 'High' ? 'rose' : 'amber'}>
          {r.severity}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Triage Status',
      render: (r) => (
        <Badge tone={r.status === 'escalated' ? 'indigo' : r.status === 'dismissed' ? 'slate' : 'amber'}>
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <DashboardShell
      role="admin"
      title="Fraud Reports"
      subtitle="Triage incoming anomaly reports from HR reviewers, employers, and document checks."
    >
      <DataTable
        data={state.fraudAlerts}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search report ID, candidate, or reason..."
        searchKeys={(r) => `${r.id} ${r.candidateName} ${r.companyName} ${r.reason}`}
        onRowClick={(r) => setSelected(r)}
      />

      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected ? `Fraud Report ${liveSelected.id}` : ''}
        subtitle={liveSelected ? `${liveSelected.candidateName} · ${liveSelected.companyName}` : ''}
        footer={
          liveSelected &&
          liveSelected.status === 'open' && (
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ShieldOff className="h-4 w-4" />}
                onClick={() => {
                  dismissFraudAlert(liveSelected.id);
                  setSelected(null);
                }}
              >
                Dismiss
              </Button>
              <Button
                variant="danger"
                size="sm"
                rightIcon={<ArrowUpRight className="h-4 w-4" />}
                onClick={() => setEscalateTarget(liveSelected)}
              >
                Open Investigation Case
              </Button>
            </div>
          )
        }
      >
        {liveSelected && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <p className="font-semibold text-rose-900">Reported Issue</p>
              <p className="mt-1 text-sm text-rose-800">{liveSelected.reason}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <p className="font-semibold text-slate-500">Claimed Summary</p>
              <p className="text-sm text-slate-900">{liveSelected.claimedSummary}</p>
              <p className="pt-2 font-semibold text-slate-500">Reference Summary</p>
              <p className="text-sm text-slate-900">{liveSelected.referenceSummary}</p>
            </div>
            <p className="text-slate-500">
              Reported by {liveSelected.reportedBy} on {formatDateTime(liveSelected.detectedAt)}
            </p>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(escalateTarget)}
        onClose={() => setEscalateTarget(null)}
        tone="danger"
        title={`Promote ${escalateTarget?.id} to Investigation Case?`}
        description="Creates an active TrustOps investigation case for evidence collection and determination."
        confirmLabel="Create Case"
        onConfirm={() => {
          if (escalateTarget) {
            escalateFraudAlert(escalateTarget.id);
            setSelected(null);
          }
        }}
      />
    </DashboardShell>
  );
};
