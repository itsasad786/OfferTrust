import React, { useMemo, useState } from 'react';
import { ShieldOff, UserCheck } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { useOfferTrust } from '../../store/offerTrustStore';
import { UserAccount, UserRole } from '../../types/domain';
import { formatDateShort } from '../../utils/formatters';

export const AdminUsers: React.FC = () => {
  const { state, toggleUserStatus } = useOfferTrust();
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [selected, setSelected] = useState<UserAccount | null>(null);
  const [confirmUser, setConfirmUser] = useState<UserAccount | null>(null);

  const filtered = useMemo(
    () => state.users.filter((u) => (roleFilter === 'all' ? true : u.role === roleFilter)),
    [state.users, roleFilter]
  );

  const liveSelected = useMemo(
    () => state.users.find((u) => u.id === selected?.id) ?? null,
    [state.users, selected]
  );

  const columns: ColumnDef<UserAccount>[] = [
    {
      key: 'name',
      header: 'User',
      sortValue: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-semibold text-white">
            {r.avatarInitials}
          </div>
          <div>
            <p className="font-semibold text-slate-900">{r.name}</p>
            <p className="text-xs text-slate-500">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (r) => <Badge tone="blue">{r.role.toUpperCase()}</Badge>,
    },
    {
      key: 'org',
      header: 'Title / Org',
      render: (r) => (
        <div>
          <p className="text-xs font-medium text-slate-800">{r.title}</p>
          <p className="text-xs text-slate-500">{r.organizationName ?? r.location}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge tone={r.status === 'active' ? 'emerald' : 'rose'}>{r.status}</Badge>
      ),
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
      title="Users"
      subtitle="Manage candidate, HR, company, and administrator accounts across the platform."
    >
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search name, email, or organization..."
        searchKeys={(r) => `${r.name} ${r.email} ${r.organizationName ?? ''} ${r.title}`}
        onRowClick={(r) => setSelected(r)}
        filterElement={
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Roles</option>
            <option value="candidate">Candidate</option>
            <option value="hr">HR Professional</option>
            <option value="company">Company</option>
            <option value="admin">Administrator</option>
          </select>
        }
      />

      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected?.name ?? ''}
        subtitle={liveSelected?.email}
        footer={
          liveSelected && (
            <div className="flex justify-end">
              <Button
                variant={liveSelected.status === 'active' ? 'danger' : 'primary'}
                size="sm"
                leftIcon={
                  liveSelected.status === 'active' ? (
                    <ShieldOff className="h-4 w-4" />
                  ) : (
                    <UserCheck className="h-4 w-4" />
                  )
                }
                onClick={() => setConfirmUser(liveSelected)}
              >
                {liveSelected.status === 'active' ? 'Suspend Account' : 'Reinstate Account'}
              </Button>
            </div>
          )
        }
      >
        {liveSelected && (
          <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
            <div className="flex justify-between px-4 py-3">
              <span className="text-slate-500">Workspace Role</span>
              <Badge tone="blue">{liveSelected.role.toUpperCase()}</Badge>
            </div>
            <div className="flex justify-between px-4 py-3">
              <span className="text-slate-500">Title</span>
              <span className="font-medium text-slate-900">{liveSelected.title}</span>
            </div>
            <div className="flex justify-between px-4 py-3">
              <span className="text-slate-500">Location</span>
              <span className="text-slate-800">{liveSelected.location}</span>
            </div>
            <div className="flex justify-between px-4 py-3">
              <span className="text-slate-500">Account Status</span>
              <Badge tone={liveSelected.status === 'active' ? 'emerald' : 'rose'}>
                {liveSelected.status}
              </Badge>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmUser)}
        onClose={() => setConfirmUser(null)}
        tone={confirmUser?.status === 'active' ? 'danger' : 'primary'}
        title={`${confirmUser?.status === 'active' ? 'Suspend' : 'Reinstate'} ${
          confirmUser?.name
        }?`}
        description="Updates account status and records an immutable audit log entry."
        confirmLabel="Confirm"
        onConfirm={() => {
          if (confirmUser) toggleUserStatus(confirmUser.id);
        }}
      />
    </DashboardShell>
  );
};
