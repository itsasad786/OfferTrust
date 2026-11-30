import React from 'react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { BarChartCard, TrendLineSvg } from '../../components/ui/Charts';
import { useOfferTrust } from '../../store/offerTrustContext';
import { calculateAnnualTotalComp, formatCurrency } from '../../utils/formatters';

export const CompanyAnalytics: React.FC = () => {
  const { isDemoMode, state, currentUser, liveAnalytics } = useOfferTrust();
  const companyId = currentUser.organizationId ?? state.organizations[0]?.id ?? '';
  const offers = state.offers.filter((o) => o.companyId === companyId);

  const avgComp =
    offers.length > 0
      ? Math.round(
          offers.reduce((acc, o) => acc + calculateAnnualTotalComp(o.compensation), 0) /
            offers.length
        )
      : 0;

  const live = liveAnalytics?.companyAnalytics;

  const deptData = isDemoMode
    ? [
        { label: 'Core Infra', value: 410, secondaryValue: 235 },
        { label: 'AI Platform', value: 488, secondaryValue: 265 },
        { label: 'Product Exp', value: 290, secondaryValue: 205 },
        { label: 'CTO Office', value: 190, secondaryValue: 145 },
      ]
    : live?.deptChartData ?? [];

  const acceptanceTrend = isDemoMode
    ? [
        { label: 'Jul', value: 68 },
        { label: 'Aug', value: 74 },
        { label: 'Sep', value: 71 },
        { label: 'Oct', value: 79 },
        { label: 'Nov', value: 84 },
      ]
    : live?.monthlyTrend ?? [];

  const acceptanceRateLabel = isDemoMode
    ? '84%'
    : `${live?.acceptanceRate ?? 0}%`;

  const verifiedCount = offers.filter(
    (o) =>
      o.verificationStatus === 'Verified' ||
      o.verificationStatus === 'issuer_attested_demo' ||
      o.verificationStatus === 'simulated_match_demo'
  ).length;

  return (
    <DashboardShell
      role="company"
      title="Company Analytics"
      subtitle="Acceptance rates, compensation competitiveness, and verification throughput."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tracked Offers" value={offers.length} subtext="Current organization cohort" />
        <StatCard
          label="Avg Annualized Package"
          value={formatCurrency(avgComp)}
          subtext="Base + Bonus + Equity/yr"
        />
        <StatCard
          label="Acceptance Rate"
          value={acceptanceRateLabel}
          subtext={`${live?.acceptedCount ?? offers.filter((o) => o.lifecycleStatus === 'accepted').length} accepted`}
          trendTone="positive"
        />
        <StatCard
          label="Verified Offers"
          value={verifiedCount}
          subtext="Issued or confirmed"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Department Offer Bands ($K)"
            description="Annualized Total Comp vs Base Salary across teams"
          />
          <div className="mt-4">
            {deptData.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                Issue your first offer to populate department compensation analytics.
              </p>
            ) : (
              <BarChartCard
                data={deptData}
                unitPrefix="$"
                unitSuffix="k"
                primaryLabel="Avg Total Comp"
                secondaryLabel="Avg Base"
              />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title={isDemoMode ? 'Offer Acceptance Velocity (%)' : 'Monthly Offer Issuance'}
            description={isDemoMode ? 'Trailing 5-month demo trend' : 'Database issuance volume'}
          />
          <div className="mt-5">
            {acceptanceTrend.length < 2 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                Trend chart populates once offers span 2+ months.
              </p>
            ) : (
              <TrendLineSvg points={acceptanceTrend} />
            )}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
};
