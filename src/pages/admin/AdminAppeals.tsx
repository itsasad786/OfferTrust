import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, XCircle } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { useOfferTrust } from '../../store/offerTrustStore';
import { AppealRecord } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';

export const AdminAppeals: React.FC = () => {
  const { state, resolveAppeal } = useOfferTrust();
  const [selected, setSelected] = useState<AppealRecord | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [confirmDecision, setConfirmDecision] = useState<{
    appeal: AppealRecord;
    decision: 'upheld' | 'overturned';
  } | null>(null);

  const liveSelected = useMemo(
    () => state.appeals.find((a) => a.id === selected?.id) ?? null,
    [state.appeals, selected]
  );

  const columns: ColumnDef<AppealRecord>[] = [
    {
      key: 'id',
      header: 'Appeal',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.id}</p>
          <p className="font-mono text-[11px] text-slate-400">{r.caseId}</p>
        </div>
      ),
    },
    {
      key: 'appellant',
      header: 'Appellant',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.appellantName}</p>
          <p className="text-xs text-slate-500">{r.appellantRole.toUpperCase()}</p>
        </div>
      ),
    },
    {
      key: 'statement',
      header: 'Statement',
      render: (r) => <p className="max-w-md truncate text-xs text-slate-600">{r.statement}</p>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge
          tone={
            r.status === 'overturned' ? 'emerald' : r.status === 'upheld' ? 'rose' : 'amber'
          }
        >
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <DashboardShell
      role="admin"
      title="Appeals"
      subtitle="Review candidate and organization appeals against TrustOps flags or suspensions."
    >
      <DataTable
        data={state.appeals}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search appeal ID, appellant, or case..."
        searchKeys={(r) => `${r.id} ${r.caseId} ${r.appellantName} ${r.statement}`}
        onRowClick={(r) => setSelected(r)}
      />

      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected ? `Appeal ${liveSelected.id}` : ''}
        subtitle={
          liveSelected
            ? `${liveSelected.appellantName} · Linked to ${liveSelected.caseId}`
            : ''
        }
        footer={
          liveSelected &&
          liveSelected.status === 'pending' && (
            <div className="flex justify-end gap-2">
              <Button
                variant="danger"
                size="sm"
                leftIcon={<XCircle className="h-4 w-4" />}
                onClick={() =>
                  setConfirmDecision({ appeal: liveSelected, decision: 'upheld' })
                }
              >
                Uphold Original Flag
              </Button>
              <Button
                size="sm"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() =>
                  setConfirmDecision({ appeal: liveSelected, decision: 'overturned' })
                }
              >
                Overturn & Restore
              </Button>
            </div>
          )
        }
      >
        {liveSelected && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="font-semibold text-slate-500">Appellant Statement</p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {liveSelected.statement}
              </p>
            </div>

            {liveSelected.evidenceFile && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 p-3.5">
                <FileText className="h-4 w-4 text-blue-600" />
                <span className="font-medium text-slate-900">{liveSelected.evidenceFile}</span>
              </div>
            )}

            <p className="text-slate-500">Submitted {formatDateTime(liveSelected.submittedAt)}</p>

            {liveSelected.status === 'pending' ? (
              <div>
                <label className="block font-medium text-slate-700">Reviewer Decision Note</label>
                <textarea
                  rows={3}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Document rationale for upholding or overturning..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
            ) : (
              liveSelected.decisionNote && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="font-semibold text-slate-500">Decision Rationale</p>
                  <p className="mt-1 text-sm text-slate-800">{liveSelected.decisionNote}</p>
                </div>
              )
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmDecision)}
        onClose={() => setConfirmDecision(null)}
        tone={confirmDecision?.decision === 'upheld' ? 'danger' : 'primary'}
        title={
          confirmDecision?.decision === 'overturned'
            ? `Overturn flag for ${confirmDecision?.appeal.appellantName}?`
            : `Uphold determination for ${confirmDecision?.appeal.appellantName}?`
        }
        description="Records the appeal decision and appends an immutable-style audit log."
        confirmLabel="Finalize Decision"
        onConfirm={() => {
          if (!confirmDecision) return;
          resolveAppeal(
            confirmDecision.appeal.id,
            confirmDecision.decision,
            decisionNote.trim() || `Appeal ${confirmDecision.decision} by TrustOps Administrator.`
          );
          setDecisionNote('');
        }}
      />
    </DashboardShell>
  );
};
