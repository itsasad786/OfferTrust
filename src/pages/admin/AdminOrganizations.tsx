import React, { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Info } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { useOfferTrust } from '../../store/offerTrustContext';
import { Organization } from '../../types/domain';
import { formatDateShort } from '../../utils/formatters';

export const AdminOrganizations: React.FC = () => {
  const { isDemoMode, state, updateOrganizationStatus } = useOfferTrust();
  const [statusFilter, setStatusFilter] = useState<'all' | Organization['kybStatus']>('all');
  const [selected, setSelected] = useState<Organization | null>(null);
  const [confirmOp, setConfirmOp] = useState<{
    org: Organization;
    nextStatus: Organization['kybStatus'];
  } | null>(null);

  const filtered = useMemo(
    () =>
      state.organizations.filter((o) =>
        statusFilter === 'all' ? true : o.kybStatus === statusFilter
      ),
    [state.organizations, statusFilter]
  );

  const liveSelected = useMemo(
    () => state.organizations.find((o) => o.id === selected?.id) ?? null,
    [state.organizations, selected]
  );

  const columns: ColumnDef<Organization>[] = [
    {
      key: 'name',
      header: 'Organization',
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.name}</p>
          <p className="font-mono text-xs text-slate-500">{r.domain}</p>
        </div>
      ),
    },
    {
      key: 'industry',
      header: 'Industry & HQ',
      render: (r) => (
        <div>
          <p className="text-slate-800">{r.industry}</p>
          <p className="text-xs text-slate-500">{r.hqLocation}</p>
        </div>
      ),
    },
    {
      key: 'kyb',
      header: 'KYB Status',
      render: (r) => (
        <Badge
          tone={
            r.kybStatus === 'verified' || r.kybStatus === 'verified_demo'
              ? 'emerald'
              : r.kybStatus === 'suspended'
                ? 'rose'
                : 'amber'
          }
        >
          {r.kybStatus.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'offers',
      header: 'Offers',
      align: 'right',
      sortValue: (r) => r.offersIssuedCount,
      render: (r) => <span className="tabular-nums font-medium">{r.offersIssuedCount}</span>,
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (r) => <span className="text-xs text-slate-500">{formatDateShort(r.joinedAt)}</span>,
    },
  ];

  return (
    <DashboardShell
      role="admin"
      title="Organizations"
      subtitle="Approve organization KYB checks, inspect domain readiness, or suspend issuers."
    >
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search organization, domain, or HQ..."
        searchKeys={(r) => `${r.name} ${r.domain} ${r.industry} ${r.hqLocation}`}
        onRowClick={(r) => setSelected(r)}
        filterElement={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | Organization['kybStatus'])}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All KYB States</option>
            <option value={isDemoMode ? 'verified_demo' : 'verified'}>
              {isDemoMode ? 'Verified (Demo)' : 'Verified'}
            </option>
            <option value="pending_review">Pending Review</option>
            <option value="info_requested">Info Requested</option>
            <option value="suspended">Suspended</option>
          </select>
        }
      />

      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected?.name ?? ''}
        subtitle={liveSelected ? `${liveSelected.domain} · ${liveSelected.industry}` : ''}
        footer={
          liveSelected && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Info className="h-4 w-4 text-amber-600" />}
                onClick={() => setConfirmOp({ org: liveSelected, nextStatus: 'info_requested' })}
              >
                Request Info
              </Button>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Ban className="h-4 w-4" />}
                onClick={() => setConfirmOp({ org: liveSelected, nextStatus: 'suspended' })}
              >
                Suspend
              </Button>
              <Button
                size="sm"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() =>
                  setConfirmOp({
                    org: liveSelected,
                    nextStatus: isDemoMode ? 'verified_demo' : ('verified' as Organization['kybStatus']),
                  })
                }
              >
                {isDemoMode ? 'Approve KYB (Demo)' : 'Approve KYB'}
              </Button>
            </div>
          )
        }
      >
        {liveSelected && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500">Authorized Signatory</span>
                <span className="font-medium text-slate-900">{liveSelected.authorizedSignatory}</span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500">
                  {isDemoMode ? 'DNS Check (Demo)' : 'DNS Check'}
                </span>
                <Badge tone={liveSelected.domainDnsCheck ? 'emerald' : 'rose'}>
                  {liveSelected.domainDnsCheck ? 'Passed' : 'Failed'}
                </Badge>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500">
                  {isDemoMode ? 'Corporate Registry (Demo)' : 'Corporate Registry'}
                </span>
                <Badge tone={liveSelected.registryCheck ? 'emerald' : 'amber'}>
                  {liveSelected.registryCheck ? 'Passed' : 'Incomplete'}
                </Badge>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500">Size Band</span>
                <span className="text-slate-800">{liveSelected.sizeBand}</span>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmOp)}
        onClose={() => setConfirmOp(null)}
        tone={confirmOp?.nextStatus === 'suspended' ? 'danger' : 'primary'}
        title={`Update ${confirmOp?.org.name} KYB status?`}
        description={`Change KYB status to ${confirmOp?.nextStatus.replace('_', ' ')}.`}
        confirmLabel="Confirm Update"
        onConfirm={() => {
          if (confirmOp) {
            updateOrganizationStatus(confirmOp.org.id, confirmOp.nextStatus);
          }
        }}
      />
    </DashboardShell>
  );
};
