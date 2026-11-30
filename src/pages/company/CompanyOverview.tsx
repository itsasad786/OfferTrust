import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  FilePlus2,
  UserCheck,
  Users,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge, VerificationBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { calculateAnnualTotalComp, formatCurrency } from '../../utils/formatters';

export const CompanyOverview: React.FC = () => {
  const { isDemoMode, state, currentUser } = useOfferTrust();
  const navigate = useWorkspaceNavigate();

  const companyId = currentUser.organizationId ?? state.organizations[0]?.id ?? '';
  const companyOrg = state.organizations.find((o) => o.id === companyId) ?? state.organizations[0];

  const companyOffers = useMemo(
    () => state.offers.filter((o) => o.companyId === companyOrg?.id),
    [state.offers, companyOrg?.id]
  );
  const pendingSubmitted = companyOffers.filter(
    (o) =>
      o.verificationStatus === 'pending_employer_demo' ||
      o.verificationStatus === 'Pending Verification'
  );
  const acceptedCount = companyOffers.filter((o) => o.lifecycleStatus === 'accepted').length;
  const isVerifiedOrg =
    companyOrg?.kybStatus === 'verified' || companyOrg?.kybStatus === 'verified_demo';

  return (
    <DashboardShell
      role="company"
      title={`${companyOrg?.name ?? 'Company'} Workspace`}
      subtitle={
        isDemoMode
          ? 'Issue attested demo offers, confirm candidate-uploaded PDFs, and track acceptance velocity.'
          : 'Issue official PDF offers with signed Passports, confirm candidate submissions, and track analytics.'
      }
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<UserCheck className="h-4 w-4" />}
            onClick={() => navigate('/company/verify-submitted')}
          >
            Verify Submitted ({pendingSubmitted.length})
          </Button>
          <Button
            size="sm"
            leftIcon={<FilePlus2 className="h-4 w-4" />}
            onClick={() => navigate('/company/issue')}
          >
            Issue New Offer
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Issued & Tracked Offers"
          value={companyOffers.length}
          subtext={isDemoMode ? 'Active & historical in sandbox' : 'Active & historical offers'}
          icon={<Briefcase className="h-4 w-4" />}
          onClick={() => navigate('/company/offers')}
        />
        <StatCard
          label="Awaiting Confirmation"
          value={pendingSubmitted.length}
          subtext="Candidate PDF uploads"
          trendTone={pendingSubmitted.length > 0 ? 'negative' : 'positive'}
          icon={<UserCheck className="h-4 w-4" />}
          onClick={() => navigate('/company/verify-submitted')}
        />
        <StatCard
          label="Accepted Offers"
          value={acceptedCount}
          subtext={isDemoMode ? 'Signed in Demo Sandbox' : 'Candidate accepted offers'}
          icon={<Users className="h-4 w-4" />}
          onClick={() => navigate('/company/candidates')}
        />
        <StatCard
          label="Org KYB Status"
          value={isVerifiedOrg ? 'Verified' : 'In Review'}
          subtext={companyOrg?.domain ?? 'Pending domain'}
          trend="KYB Checklist"
          trendTone="positive"
          icon={<Award className="h-4 w-4" />}
          onClick={() => navigate('/company/org-verification')}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Recent Company Offers"
            description="Offers issued by your organization or naming your domain."
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/company/offers')}>
                Manage all <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {companyOffers.slice(0, 5).map((offer) => (
              <div
                key={offer.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {offer.candidateName} · <span className="font-normal text-slate-600">{offer.roleTitle}</span>
                  </p>
                  <p className="font-mono text-xs text-slate-400">
                    {offer.id} · {offer.passportToken}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums text-xs font-semibold text-slate-800">
                    {formatCurrency(calculateAnnualTotalComp(offer.compensation))}/yr
                  </span>
                  <VerificationBadge status={offer.verificationStatus} compact />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Organization Trust Checks"
            description={
              isDemoMode
                ? 'Simulated domain & signatory readiness'
                : 'Domain, registry, and signatory KYB readiness'
            }
          />
          <div className="mt-4 space-y-3 text-xs">
            {[
              { label: 'DNS TXT Domain Ownership', ok: companyOrg?.domainDnsCheck },
              { label: 'Corporate Registry Filing', ok: companyOrg?.registryCheck },
              { label: 'Authorized HR Signatory', ok: companyOrg?.signatoryVerified },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
              >
                <span className="font-medium text-slate-700">{item.label}</span>
                <Badge tone={item.ok ? 'emerald' : 'amber'}>
                  <CheckCircle2 className="h-3 w-3" />
                  {item.ok ? 'Passed' : 'Pending'}
                </Badge>
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 w-full"
            onClick={() => navigate('/company/org-verification')}
          >
            View KYB Details
          </Button>
        </Card>
      </div>
    </DashboardShell>
  );
};
