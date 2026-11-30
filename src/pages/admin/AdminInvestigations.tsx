import React, { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquarePlus, ShieldBan } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useOfferTrust } from '../../store/offerTrustStore';
import { InvestigationCase } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';

export const AdminInvestigations: React.FC = () => {
  const { state, updateInvestigationCase, addBlacklistEntry } = useOfferTrust();
  const [selectedId, setSelectedId] = useState<string>(state.investigationCases[0]?.id ?? '');
  const [noteInput, setNoteInput] = useState('');
  const [resolveOp, setResolveOp] = useState<{
    target: InvestigationCase;
    status: 'resolved_fraud' | 'resolved_cleared';
  } | null>(null);

  const selected = useMemo(
    () => state.investigationCases.find((c) => c.id === selectedId) ?? state.investigationCases[0],
    [state.investigationCases, selectedId]
  );

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteInput.trim()) return;
    await updateInvestigationCase(selected.id, 'in_review', noteInput.trim());
    setNoteInput('');
  };

  return (
    <DashboardShell
      role="admin"
      title="Investigation Cases"
      subtitle="Review evidence timelines, add investigator notes, and issue formal determinations."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4" padding="sm">
          <p className="px-2 pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Case Queue ({state.investigationCases.length})
          </p>
          <div className="space-y-2">
            {state.investigationCases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full rounded-xl border p-3 text-left transition-colors ${
                  selected?.id === c.id
                    ? 'border-blue-600 bg-blue-50/45'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-900">{c.id}</span>
                  <Badge tone={c.severity === 'Critical' || c.severity === 'High' ? 'rose' : 'amber'}>
                    {c.severity}
                  </Badge>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-800">{c.subjectName}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Status: {c.status.replace('_', ' ')}
                </p>
              </button>
            ))}
          </div>
        </Card>

        {selected && (
          <Card className="lg:col-span-8" padding="lg">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-blue-700">{selected.id}</span>
                  <Badge tone="slate">{selected.subjectType}</Badge>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">{selected.subjectName}</h2>
                <p className="text-xs text-slate-500">Assigned to {selected.assignedTo}</p>
              </div>
              <Badge
                tone={
                  selected.status === 'resolved_cleared'
                    ? 'emerald'
                    : selected.status === 'resolved_fraud'
                      ? 'rose'
                      : 'amber'
                }
              >
                {selected.status.replace('_', ' ')}
              </Badge>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
              {selected.summary}
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Investigator Notes & Evidence Log
              </h3>
              <div className="mt-3 space-y-3">
                {selected.notes.map((n) => (
                  <div key={n.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-semibold text-slate-900">{n.author}</span>
                      <span>{formatDateTime(n.timestamp)}</span>
                    </div>
                    <p className="mt-1.5 text-slate-700">{n.content}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={addNote} className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add an investigator note to the case timeline..."
                  className="min-h-10 flex-1 rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
                <Button type="submit" variant="outline" leftIcon={<MessageSquarePlus className="h-4 w-4" />}>
                  Add Note
                </Button>
              </form>
            </div>

            {selected.status !== 'resolved_cleared' && selected.status !== 'resolved_fraud' && (
              <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-5">
                <Button
                  variant="outline"
                  leftIcon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  onClick={() => setResolveOp({ target: selected, status: 'resolved_cleared' })}
                >
                  Clear & Close Case
                </Button>
                <Button
                  variant="danger"
                  leftIcon={<ShieldBan className="h-4 w-4" />}
                  onClick={() => setResolveOp({ target: selected, status: 'resolved_fraud' })}
                >
                  Confirm Fraud & Blacklist
                </Button>
              </div>
            )}
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(resolveOp)}
        onClose={() => setResolveOp(null)}
        tone={resolveOp?.status === 'resolved_fraud' ? 'danger' : 'primary'}
        title={
          resolveOp?.status === 'resolved_fraud'
            ? `Confirm fraud on ${resolveOp?.target.id}?`
            : `Clear ${resolveOp?.target.id}?`
        }
        description={
          resolveOp?.status === 'resolved_fraud'
            ? 'Closes the investigation as Confirmed Fraud and adds the subject to the Blacklist Registry.'
            : 'Marks the investigation as Resolved — Cleared after evidence review.'
        }
        confirmLabel="Confirm Determination"
        onConfirm={async () => {
          if (!resolveOp) return;
          await updateInvestigationCase(
            resolveOp.target.id,
            resolveOp.status,
            resolveOp.status === 'resolved_fraud'
              ? 'Determination: Confirmed Fraud (added to Blacklist Registry).'
              : 'Determination: Cleared after evidence review.'
          );
          if (resolveOp.status === 'resolved_fraud') {
            await addBlacklistEntry({
              entityValue: resolveOp.target.subjectName,
              entityType:
                resolveOp.target.subjectType === 'Organization' ? 'Organization' : 'Document Hash',
              reason: `Confirmed via Investigation ${resolveOp.target.id}`,
              severity: 'High',
            });
          }
        }}
      />
    </DashboardShell>
  );
};
