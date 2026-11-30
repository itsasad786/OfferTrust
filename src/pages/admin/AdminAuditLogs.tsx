import React, { useMemo, useState } from 'react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useOfferTrust } from '../../store/offerTrustStore';
import { AuditLogEntry } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';

export const AdminAuditLogs: React.FC = () => {
  const { state } = useOfferTrust();
  const [roleFilter, setRoleFilter] = useState<'all' | AuditLogEntry['actorRole']>('all');

  const filtered = useMemo(
    () =>
      state.auditLogs.filter((l) => (roleFilter === 'all' ? true : l.actorRole === roleFilter)),
    [state.auditLogs, roleFilter]
  );

  const columns: ColumnDef<AuditLogEntry>[] = [
    {
      key: 'id',
      header: 'Event',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.action}</p>
          <p className="font-mono text-[11px] text-slate-400">{r.id}</p>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Actor & Role',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.actorName}</p>
          <p className="text-xs text-slate-500">
            {r.actorRole.toUpperCase()} {r.organization ? `· ${r.organization}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'resource',
      header: 'Resource',
      render: (r) => (
        <Badge tone="slate">
          {r.resourceType}: {r.resourceId}
        </Badge>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (r) => <p className="max-w-md text-xs text-slate-600">{r.details}</p>,
    },
    {
      key: 'time',
      header: 'Timestamp',
      sortValue: (r) => r.timestamp,
      render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.timestamp)}</span>,
    },
  ];

  return (
    <DashboardShell
      role="admin"
      title="Platform Audit Logs"
      subtitle="Global chronological event trail across Candidate, HR, Company, and Admin actions."
    >
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search action, actor, resource, or details..."
        searchKeys={(r) => `${r.action} ${r.actorName} ${r.resourceId} ${r.details}`}
        filterElement={
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | AuditLogEntry['actorRole'])}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Actor Roles</option>
            <option value="candidate">Candidate</option>
            <option value="hr">HR Professional</option>
            <option value="company">Company</option>
            <option value="admin">Administrator</option>
          </select>
        }
      />
    </DashboardShell>
  );
};
