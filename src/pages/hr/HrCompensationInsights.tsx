import React, { useEffect, useMemo, useState } from 'react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { BarChartCard } from '../../components/ui/Charts';
import { apiRequest } from '../../services/apiClient';
import { offerService } from '../../services/offerTrustService';
import { useOfferTrust } from '../../store/offerTrustContext';
import { calculateAnnualTotalComp, formatCurrency } from '../../utils/formatters';

interface LiveInsightsPayload {
  count: number;
  avgBase: number;
  p25: number;
  median: number;
  p75: number;
  p90: number;
  chartData: { label: string; value: number; secondaryValue?: number }[];
  privacyNote: string;
}

export const HrCompensationInsights: React.FC = () => {
  const { isDemoMode, state } = useOfferTrust();
  const [levelFilter, setLevelFilter] = useState<'all' | 'L5' | 'L6' | 'L7'>('all');
  const [liveInsights, setLiveInsights] = useState<LiveInsightsPayload | null>(null);

  useEffect(() => {
    if (isDemoMode) return;
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<LiveInsightsPayload>(
          `/api/hr/compensation-insights?level=${encodeURIComponent(levelFilter)}`
        );
        if (active) setLiveInsights(res);
      } catch {
        // Keep null
      }
    })();
    return () => {
      active = false;
    };
  }, [isDemoMode, levelFilter]);

  const demoBenchmarks = useMemo(
    () => offerService.computeCompensationBenchmarks(state.offers, levelFilter),
    [state.offers, levelFilter]
  );

  const demoChartData = useMemo(() => {
    const filtered =
      levelFilter === 'all'
        ? state.offers
        : state.offers.filter((o) => o.level.toLowerCase().includes(levelFilter.toLowerCase()));
    return filtered.slice(0, 6).map((o) => ({
      label: o.companyName.split(' ')[0] + ' ' + o.level.split(' ')[0],
      value: Math.round(calculateAnnualTotalComp(o.compensation) / 1000),
      secondaryValue: Math.round(o.compensation.baseSalary / 1000),
    }));
  }, [state.offers, levelFilter]);

  const benchmarks = isDemoMode
    ? demoBenchmarks
    : liveInsights ?? { count: 0, avgBase: 0, p25: 0, median: 0, p75: 0, p90: 0 };
  const chartData = isDemoMode ? demoChartData : liveInsights?.chartData ?? [];

  return (
    <DashboardShell
      role="hr"
      title="Compensation Insights"
      subtitle={
        isDemoMode
          ? 'Aggregated total-compensation bands across simulated offers in the Demo Sandbox.'
          : 'Anonymized, aggregated compensation percentiles computed from persisted database records.'
      }
      actions={
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value as 'all' | 'L5' | 'L6' | 'L7')}
          className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
        >
          <option value="all">All Levels</option>
          <option value="L5">L5 / Senior</option>
          <option value="L6">L6 / Staff & Principal</option>
          <option value="L7">L7 / VP & Principal</option>
        </select>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Sample Size"
          value={benchmarks.count}
          subtext="Aggregated non-rejected offers"
        />
        <StatCard
          label="Average Base Salary"
          value={formatCurrency(benchmarks.avgBase)}
          subtext="Annual cash base"
        />
        <StatCard
          label="Median Total Comp"
          value={formatCurrency(benchmarks.median)}
          subtext="Base + Bonus + Annualized Equity"
          trend="P50"
          trendTone="positive"
        />
        <StatCard
          label="P75 Total Comp"
          value={formatCurrency(benchmarks.p75)}
          subtext={`P90: ${formatCurrency(benchmarks.p90)}`}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader
            title="Annualized Total Comp vs Base Salary ($K)"
            description="Hover bars to compare anonymized cohort total package against base salary."
          />
          <div className="mt-4">
            {chartData.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                No compensation records match this level filter yet.
              </p>
            ) : (
              <BarChartCard
                data={chartData}
                unitPrefix="$"
                unitSuffix="k"
                primaryLabel="Annualized Total Comp"
                secondaryLabel="Base Salary"
              />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader title="Percentile Distribution" description="Privacy-protected band thresholds" />
          <div className="mt-5 space-y-4">
            {[
              { label: '25th Percentile (P25)', value: benchmarks.p25, pct: 45 },
              { label: 'Median (P50)', value: benchmarks.median, pct: 65 },
              { label: '75th Percentile (P75)', value: benchmarks.p75, pct: 82 },
              { label: '90th Percentile (P90)', value: benchmarks.p90, pct: 95 },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">{row.label}</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatCurrency(row.value)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    style={{ width: `${row.pct}%` }}
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
};
