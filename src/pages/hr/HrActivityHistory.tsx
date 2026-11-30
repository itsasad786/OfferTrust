import React from 'react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { useOfferTrust } from '../../store/offerTrustStore';
import { AuditLogEntry } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';

export const HrActivityHistory: React.FC = () => {
  const { state } = useOfferTrust();

  const hrLogs = state.auditLogs.filter(
    (log) => log.actorRole === 'hr' || log.resourceType === 'Offer' || log.resourceType === 'FraudAlert'
  );

  const columns: ColumnDef<AuditLogEntry>[] = [
    {
      key: 'action',
      header: 'Action',
      render: (r) => <span className="font-mono text-xs font-semibold text-slate-900">{r.action}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      sortValue: (r) => r.actorName,
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.actorName}</p>
          <p className="text-xs text-slate-500">{r.organization ?? r.actorRole}</p>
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
      role="hr"
      title="Activity History"
      subtitle="Audit trail of HR verification lookups, status updates, and discrepancy escalations."
    >
      <DataTable
        data={hrLogs}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search action, actor, or offer ID..."
        searchKeys={(r) => `${r.action} ${r.actorName} ${r.resourceId} ${r.details}`}
      />
    </DashboardShell>
  );
};
