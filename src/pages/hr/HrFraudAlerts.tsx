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

export const HrFraudAlerts: React.FC = () => {
  const { state, escalateFraudAlert, dismissFraudAlert } = useOfferTrust();
  const [sevFilter, setSevFilter] = useState<'all' | FraudAlert['severity']>('all');
  const [selected, setSelected] = useState<FraudAlert | null>(null);
  const [escalateTarget, setEscalateTarget] = useState<FraudAlert | null>(null);

  const filtered = useMemo(() => {
    return state.fraudAlerts.filter((a) => (sevFilter === 'all' ? true : a.severity === sevFilter));
  }, [state.fraudAlerts, sevFilter]);

  const liveSelected = useMemo(
    () => state.fraudAlerts.find((a) => a.id === selected?.id) ?? null,
    [state.fraudAlerts, selected]
  );

  const columns: ColumnDef<FraudAlert>[] = [
    {
      key: 'id',
      header: 'Alert',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.id}</p>
          <p className="text-xs text-slate-500">{r.offerId}</p>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Candidate & Employer',
      sortValue: (r) => r.candidateName,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.candidateName}</p>
          <p className="text-xs text-slate-500">{r.companyName}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Anomaly Summary',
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
      header: 'Status',
      render: (r) => (
        <Badge
          tone={
            r.status === 'escalated'
              ? 'indigo'
              : r.status === 'dismissed'
                ? 'slate'
                : 'amber'
          }
        >
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <DashboardShell
      role="hr"
      title="Fraud Alerts"
      subtitle="Investigate compensation anomalies and escalate suspicious records to Admin TrustOps."
    >
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search candidate, company, or alert reason..."
        searchKeys={(r) => `${r.id} ${r.candidateName} ${r.companyName} ${r.reason}`}
        onRowClick={(r) => setSelected(r)}
        filterElement={
          <select
            value={sevFilter}
            onChange={(e) => setSevFilter(e.target.value as 'all' | FraudAlert['severity'])}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        }
      />

      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected ? `Fraud Alert ${liveSelected.id}` : ''}
        subtitle={liveSelected ? `${liveSelected.candidateName} · ${liveSelected.companyName}` : ''}
        footer={
          liveSelected &&
          liveSelected.status === 'open' && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ShieldOff className="h-4 w-4" />}
                onClick={() => {
                  dismissFraudAlert(liveSelected.id);
                  setSelected(null);
                }}
              >
                Dismiss Alert
              </Button>
              <Button
                variant="danger"
                size="sm"
                rightIcon={<ArrowUpRight className="h-4 w-4" />}
                onClick={() => setEscalateTarget(liveSelected)}
              >
                Escalate to Admin Case
              </Button>
            </div>
          )
        }
      >
        {liveSelected && (
          <div className="space-y-4">
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
              <p className="text-xs font-semibold text-rose-900">Discrepancy Reason</p>
              <p className="mt-1 text-sm text-rose-800">{liveSelected.reason}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4 text-xs">
                <p className="font-semibold text-slate-500">Claimed in Offer</p>
                <p className="mt-1.5 text-sm font-medium text-slate-900">
                  {liveSelected.claimedSummary}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 text-xs">
                <p className="font-semibold text-slate-500">Reference Comparison</p>
                <p className="mt-1.5 text-sm font-medium text-slate-900">
                  {liveSelected.referenceSummary}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 text-xs text-slate-600">
              Detected by <strong>{liveSelected.reportedBy}</strong> on{' '}
              {formatDateTime(liveSelected.detectedAt)}.
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(escalateTarget)}
        onClose={() => setEscalateTarget(null)}
        tone="danger"
        title={`Escalate ${escalateTarget?.id} to TrustOps?`}
        description="This opens a formal Investigation Case visible in the Administrator dashboard."
        confirmLabel="Escalate Case"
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
