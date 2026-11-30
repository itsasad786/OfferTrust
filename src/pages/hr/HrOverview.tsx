import React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  ClipboardCheck,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { formatDateShort } from '../../utils/formatters';

export const HrOverview: React.FC = () => {
  const { isDemoMode, state } = useOfferTrust();
  const navigate = useWorkspaceNavigate();

  const pendingReqs = state.verificationRequests.filter((r) => r.status === 'pending');
  const openAlerts = state.fraudAlerts.filter((a) => a.status === 'open' || a.status === 'escalated');
  const matchedCount = state.verificationRequests.filter(
    (r) => r.status === 'verified' || r.status === 'matched_demo'
  ).length;

  return (
    <DashboardShell
      role="hr"
      title="HR Verification Overview"
      subtitle="Monitor candidate verification requests, compensation benchmarks, and active discrepancy alerts."
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Search className="h-4 w-4" />}
            onClick={() => navigate('/hr/search')}
          >
            Search Candidate
          </Button>
          <Button
            size="sm"
            leftIcon={<ClipboardCheck className="h-4 w-4" />}
            onClick={() => navigate('/hr/verify')}
          >
            Verify Offer
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pending Verifications"
          value={pendingReqs.length}
          subtext="Awaiting HR or issuer check"
          icon={<BadgeCheck className="h-4 w-4" />}
          onClick={() => navigate('/hr/requests')}
        />
        <StatCard
          label={isDemoMode ? 'Simulated Matches' : 'Verified Requests'}
          value={matchedCount}
          subtext={isDemoMode ? 'Demo checks completed' : 'Confirmed offer checks'}
          trendTone="positive"
          trend="100% logged"
          icon={<ClipboardCheck className="h-4 w-4" />}
          onClick={() => navigate('/hr/activity')}
        />
        <StatCard
          label="Open Fraud Alerts"
          value={openAlerts.length}
          subtext="Discrepancies requiring triage"
          trendTone={openAlerts.length > 0 ? 'negative' : 'positive'}
          icon={<ShieldAlert className="h-4 w-4" />}
          onClick={() => navigate('/hr/fraud-alerts')}
        />
        <StatCard
          label="Tracked Offers"
          value={state.offers.length}
          subtext="Available for comp benchmarks"
          icon={<TrendingUp className="h-4 w-4" />}
          onClick={() => navigate('/hr/compensation')}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Verification Queue"
            description="Pending candidate offer checks across your recruiting pipeline."
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/hr/requests')}>
                Open queue <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {state.verificationRequests.slice(0, 4).map((req) => (
              <div
                key={req.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{req.candidateName}</span>
                    <span className="font-mono text-[11px] text-slate-400">{req.id}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {req.companyName} · {req.roleTitle}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={req.priority === 'Urgent' ? 'rose' : 'slate'}>{req.priority}</Badge>
                  <Badge
                    tone={
                      req.status === 'matched_demo'
                        ? 'emerald'
                        : req.status === 'flagged'
                          ? 'rose'
                          : 'amber'
                    }
                  >
                    {req.status.replace('_', ' ')}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Recent Discrepancy Alerts"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/hr/fraud-alerts')}>
                Triage all
              </Button>
            }
          />
          <div className="mt-4 space-y-3">
            {state.fraudAlerts.slice(0, 3).map((alert) => (
              <div key={alert.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{alert.candidateName}</span>
                  <Badge tone={alert.severity === 'High' || alert.severity === 'Critical' ? 'rose' : 'amber'}>
                    {alert.severity}
                  </Badge>
                </div>
                <p className="mt-1 text-slate-600">{alert.reason}</p>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {alert.companyName} · {formatDateShort(alert.detectedAt)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
};
