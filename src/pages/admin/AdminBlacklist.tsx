import React, { useState } from 'react';
import { Plus, RotateCcw, ShieldBan } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useOfferTrust } from '../../store/offerTrustStore';
import { BlacklistEntry } from '../../types/domain';
import { formatDateShort } from '../../utils/formatters';

export const AdminBlacklist: React.FC = () => {
  const { state, addBlacklistEntry, toggleBlacklistStatus } = useOfferTrust();
  const [entityValue, setEntityValue] = useState('');
  const [entityType, setEntityType] = useState<BlacklistEntry['entityType']>('Domain');
  const [severity, setSeverity] = useState<BlacklistEntry['severity']>('High');
  const [reason, setReason] = useState('');
  const [toggleTarget, setToggleTarget] = useState<BlacklistEntry | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityValue.trim() || !reason.trim()) return;
    await addBlacklistEntry({
      entityValue: entityValue.trim(),
      entityType,
      severity,
      reason: reason.trim(),
    });
    setEntityValue('');
    setReason('');
  };

  const columns: ColumnDef<BlacklistEntry>[] = [
    {
      key: 'entity',
      header: 'Flagged Entity',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.entityValue}</p>
          <p className="text-xs text-slate-500">{r.entityType}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (r) => <p className="max-w-sm text-xs text-slate-700">{r.reason}</p>,
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (r) => <Badge tone="rose">{r.severity}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge tone={r.status === 'active' ? 'rose' : 'slate'}>{r.status}</Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <Button
          variant="outline"
          size="sm"
          leftIcon={r.status === 'active' ? <RotateCcw className="h-3.5 w-3.5" /> : <ShieldBan className="h-3.5 w-3.5" />}
          onClick={(e) => {
            e.stopPropagation();
            setToggleTarget(r);
          }}
        >
          {r.status === 'active' ? 'Lift' : 'Reactivate'}
        </Button>
      ),
    },
  ];

  return (
    <DashboardShell
      role="admin"
      title="Blacklist Registry"
      subtitle="Manage blocked domains, tampered document hashes, and suspended entities."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <DataTable
            data={state.blacklist}
            columns={columns}
            keyExtractor={(r) => r.id}
            searchPlaceholder="Search domain, hash, or reason..."
            searchKeys={(r) => `${r.entityValue} ${r.entityType} ${r.reason}`}
          />
        </div>

        <Card className="lg:col-span-4 h-fit">
          <CardHeader
            title="Add Blacklist Rule"
            description="Block suspicious domains, organizations, or document hashes."
          />
          <form onSubmit={handleAdd} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Entity Type</label>
              <select
                value={entityType}
                onChange={(e) => setEntityType(e.target.value as BlacklistEntry['entityType'])}
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="Domain">Domain</option>
                <option value="Document Hash">Document Hash</option>
                <option value="Organization">Organization</option>
                <option value="Account">Account</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Value</label>
              <input
                type="text"
                required
                value={entityValue}
                onChange={(e) => setEntityValue(e.target.value)}
                placeholder="spoofed-offers.example"
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Severity</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as BlacklistEntry['severity'])}
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Reason</label>
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for blacklisting..."
                className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <Button type="submit" className="w-full" leftIcon={<Plus className="h-4 w-4" />}>
              Add to Blacklist
            </Button>
          </form>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        tone={toggleTarget?.status === 'active' ? 'primary' : 'danger'}
        title={`${toggleTarget?.status === 'active' ? 'Lift' : 'Reactivate'} blacklist rule?`}
        description={`Entity: ${toggleTarget?.entityValue} (added ${
          toggleTarget ? formatDateShort(toggleTarget.addedAt) : ''
        }).`}
        confirmLabel="Confirm"
        onConfirm={() => {
          if (toggleTarget) toggleBlacklistStatus(toggleTarget.id);
        }}
      />
    </DashboardShell>
  );
};
