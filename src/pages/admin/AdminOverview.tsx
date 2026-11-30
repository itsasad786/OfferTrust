import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  FolderSearch,
  Scale,
  ShieldBan,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { TrendLineSvg } from '../../components/ui/Charts';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { formatDateShort } from '../../utils/formatters';

export const AdminOverview: React.FC = () => {
  const { isDemoMode, state, liveAnalytics } = useOfferTrust();
  const navigate = useWorkspaceNavigate();

  const pendingOrgs = state.organizations.filter(
    (o) => o.kybStatus !== 'verified' && o.kybStatus !== 'verified_demo'
  ).length;
  const openCases = state.investigationCases.filter(
    (c) => c.status === 'open' || c.status === 'in_review'
  ).length;
  const pendingAppeals = state.appeals.filter((a) => a.status === 'pending').length;
  const activeBlacklist = state.blacklist.filter((b) => b.status === 'active').length;

  const trustPoints = isDemoMode
    ? [
        { label: 'Jul', value: 18 },
        { label: 'Aug', value: 24 },
        { label: 'Sep', value: 21 },
        { label: 'Oct', value: 32 },
        { label: 'Nov', value: 39 },
      ]
    : liveAnalytics?.adminThroughputTrend ?? [];

  return (
    <DashboardShell
      role="admin"
      title="TrustOps Administration"
      subtitle="Platform-wide governance over organizations, investigations, blacklist entries, and appeals."
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Scale className="h-4 w-4" />}
            onClick={() => navigate('/admin/appeals')}
          >
            Appeals ({pendingAppeals})
          </Button>
          <Button
            size="sm"
            leftIcon={<FolderSearch className="h-4 w-4" />}
            onClick={() => navigate('/admin/investigations')}
          >
            Active Cases ({openCases})
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pending Org KYB"
          value={pendingOrgs}
          subtext={`${state.organizations.length} total organizations`}
          icon={<Building2 className="h-4 w-4" />}
          onClick={() => navigate('/admin/organizations')}
        />
        <StatCard
          label="Open Investigations"
          value={openCases}
          subtext="Escalated trust reviews"
          trendTone={openCases > 0 ? 'negative' : 'positive'}
          icon={<FolderSearch className="h-4 w-4" />}
          onClick={() => navigate('/admin/investigations')}
        />
        <StatCard
          label="Active Blacklist Rules"
          value={activeBlacklist}
          subtext="Domains & document hashes"
          icon={<ShieldBan className="h-4 w-4" />}
          onClick={() => navigate('/admin/blacklist')}
        />
        <StatCard
          label="Registered Accounts"
          value={state.users.length}
          subtext="Across all 4 roles"
          icon={<Users className="h-4 w-4" />}
          onClick={() => navigate('/admin/users')}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Platform Verification Throughput"
            description={
              isDemoMode
                ? 'Monthly platform verification volume (Demo Sandbox)'
                : 'Database-backed offer verification volume'
            }
          />
          <div className="mt-4">
            {trustPoints.length < 2 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                Throughput trend chart renders once activity spans multiple months ({state.offers.length} current offers).
              </p>
            ) : (
              <TrendLineSvg points={trustPoints} strokeColor="#0F172A" />
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => navigate('/admin/offer-verification')}
              className="rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"
            >
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              <p className="mt-1.5 text-xs font-semibold text-slate-900">Offer Monitor</p>
              <p className="text-[11px] text-slate-500">{state.offers.length} records</p>
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/fraud-reports')}
              className="rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"
            >
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              <p className="mt-1.5 text-xs font-semibold text-slate-900">Fraud Reports</p>
              <p className="text-[11px] text-slate-500">{state.fraudAlerts.length} reports</p>
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/audit-logs')}
              className="rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"
            >
              <ArrowRight className="h-4 w-4 text-slate-600" />
              <p className="mt-1.5 text-xs font-semibold text-slate-900">Global Audit</p>
              <p className="text-[11px] text-slate-500">{state.auditLogs.length} events</p>
            </button>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Priority Investigation Queue"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/admin/investigations')}>
                Open console
              </Button>
            }
          />
          <div className="mt-4 space-y-3">
            {state.investigationCases.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No active investigation cases in queue.
              </p>
            ) : (
              state.investigationCases.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900">{c.id}</span>
                    <Badge tone={c.severity === 'Critical' || c.severity === 'High' ? 'rose' : 'amber'}>
                      {c.severity}
                    </Badge>
                  </div>
                  <p className="mt-1 font-semibold text-slate-800">{c.subjectName}</p>
                  <p className="mt-1 line-clamp-2 text-slate-500">{c.summary}</p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Opened {formatDateShort(c.openedAt)} · {c.status.replace('_', ' ')}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
};
