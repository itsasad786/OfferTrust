import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  FileText,
  History,
  Lock,
  QrCode,
  Upload,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { OfferDetailDrawer } from '../../components/layout/OfferDetailDrawer';
import { VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { OfferRecord } from '../../types/domain';
import {
  calculateAnnualTotalComp,
  formatCurrency,
  formatDateShort,
  formatDateTime,
} from '../../utils/formatters';

export const CandidateOverview: React.FC = () => {
  const { isDemoMode, state, currentUser } = useOfferTrust();
  const navigate = useWorkspaceNavigate();
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);

  const candidateId = currentUser.role === 'candidate' ? currentUser.id : 'usr-cand-1';
  const myOffers = useMemo(
    () => state.offers.filter((o) => o.candidateId === candidateId),
    [state.offers, candidateId]
  );
  const consent = state.consents[candidateId];
  const myLogs = useMemo(
    () => state.verificationLogs.filter((l) => l.candidateId === candidateId),
    [state.verificationLogs, candidateId]
  );
  const unreadNotifs = state.notifications.filter(
    (n) => n.targetRole === 'candidate' && !n.read
  ).length;

  const attestedCount = myOffers.filter(
    (o) =>
      o.verificationStatus === 'Verified' ||
      o.verificationStatus === 'issuer_attested_demo' ||
      o.verificationStatus === 'simulated_match_demo'
  ).length;
  const activeGrants = consent?.grants.filter((g) => g.status === 'active').length ?? 0;

  return (
    <DashboardShell
      role="candidate"
      title={`Welcome back, ${currentUser.role === 'candidate' ? currentUser.name.split(' ')[0] : 'Maya'}`}
      subtitle="Manage your offer letters, control salary privacy, and share verified QR Passports."
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<QrCode className="h-4 w-4" />}
            onClick={() => navigate('/candidate/passport')}
          >
            Offer Passport
          </Button>
          <Button
            size="sm"
            leftIcon={<Upload className="h-4 w-4" />}
            onClick={() => navigate('/candidate/upload')}
          >
            Upload Offer
          </Button>
        </>
      }
    >
      {/* Interactive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Offers"
          value={myOffers.length}
          subtext={
            isDemoMode
              ? `${attestedCount} issuer/simulated attested`
              : `${attestedCount} verified by issuer`
          }
          trend="Click to inspect"
          trendTone="positive"
          icon={<FileText className="h-4 w-4" />}
          onClick={() => navigate('/candidate/offers')}
        />
        <StatCard
          label="Active Org Access Grants"
          value={activeGrants}
          subtext={consent?.allowHrDirectorySearch ? 'HR search enabled' : 'HR search private'}
          icon={<Lock className="h-4 w-4" />}
          onClick={() => navigate('/candidate/sharing')}
        />
        <StatCard
          label="Passport Checks"
          value={myLogs.length}
          subtext={isDemoMode ? 'Simulated verification lookups' : 'Passport verification lookups'}
          icon={<History className="h-4 w-4" />}
          onClick={() => navigate('/candidate/history')}
        />
        <StatCard
          label="Unread Alerts"
          value={unreadNotifs}
          subtext="Consent & status updates"
          trendTone={unreadNotifs > 0 ? 'neutral' : 'positive'}
          icon={<Bell className="h-4 w-4" />}
          onClick={() => navigate('/candidate/notifications')}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Offers */}
        <Card className="lg:col-span-7">
          <CardHeader
            title="Your Offer Portfolio"
            description="Select any offer to open the full compensation breakdown and timeline drawer."
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/candidate/offers')}>
                View all <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {myOffers.map((offer) => (
              <button
                key={offer.id}
                type="button"
                onClick={() => setSelectedOffer(offer)}
                className="flex w-full flex-col gap-2 py-3.5 text-left transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between px-2 rounded-lg"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{offer.companyName}</span>
                    <span className="font-mono text-[11px] text-slate-400">{offer.id}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-600">
                    {offer.roleTitle} · {offer.location} ({offer.workMode})
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <span className="tabular-nums text-sm font-semibold text-slate-900">
                    {formatCurrency(calculateAnnualTotalComp(offer.compensation))}/yr
                  </span>
                  <VerificationBadge status={offer.verificationStatus} compact />
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* Consent & Recent Verification Snapshot */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader
              title="Privacy & Consent Posture"
              description="Current disclosure rules applied to your QR Passport."
              action={
                <Button variant="outline" size="sm" onClick={() => navigate('/candidate/sharing')}>
                  Configure
                </Button>
              }
            />
            <div className="mt-4 space-y-2.5 text-xs">
              {[
                { label: 'Employer & Role Title', enabled: consent?.showEmployerAndRole },
                { label: 'Base Salary Figure', enabled: consent?.showBaseSalary },
                { label: 'Bonus & Equity Grant', enabled: consent?.showBonusAndEquity },
                { label: 'Signing Bonus', enabled: consent?.showSigningBonus },
                { label: 'Target Start Date', enabled: consent?.showStartDates },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                >
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      item.enabled ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.enabled ? 'Visible' : 'Redacted'}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Recent Passport Checks"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate('/candidate/history')}>
                  Full log
                </Button>
              }
            />
            <div className="mt-3 space-y-3">
              {myLogs.slice(0, 3).map((log) => (
                <div key={log.id} className="rounded-lg border border-slate-100 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{log.verifierOrg}</span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateShort(log.checkedAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-600">
                    {log.verifierName} · {log.outcome}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Checked {formatDateTime(log.checkedAt)}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <OfferDetailDrawer
        offer={selectedOffer}
        open={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        footer={
          selectedOffer && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedOffer(null);
                  navigate(`/verify/${selectedOffer.passportToken}`);
                }}
              >
                Preview Public Passport
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setSelectedOffer(null);
                  navigate('/candidate/offers');
                }}
              >
                Manage in My Offers
              </Button>
            </div>
          )
        }
      />
    </DashboardShell>
  );
};
