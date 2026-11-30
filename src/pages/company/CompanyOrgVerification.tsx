import React from 'react';
import { CheckCircle2, Clock, Globe, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { useOfferTrust } from '../../store/offerTrustContext';

export const CompanyOrgVerification: React.FC = () => {
  const { isDemoMode, state, currentUser, updateOrganizationStatus, submitCompanyKyb, pushToast } =
    useOfferTrust();
  const companyId = currentUser.organizationId ?? state.organizations[0]?.id ?? '';
  const org = state.organizations.find((o) => o.id === companyId) ?? state.organizations[0];

  if (!org) {
    return (
      <DashboardShell role="company" title="Organization Verification">
        <Card>
          <p className="text-sm text-slate-600">No organization associated with this account.</p>
        </Card>
      </DashboardShell>
    );
  }

  const isVerified = org.kybStatus === 'verified' || org.kybStatus === 'verified_demo';

  const checks = [
    {
      title: 'Corporate Domain DNS TXT Record',
      detail: `offertrust-verify=${org.domain}`,
      passed: org.domainDnsCheck,
    },
    {
      title: 'Business Entity Registry Filing',
      detail: `${org.name} · ${org.hqLocation}`,
      passed: org.registryCheck,
    },
    {
      title: 'Authorized HR Signatory Attestation',
      detail: org.authorizedSignatory,
      passed: org.signatoryVerified,
    },
  ];

  return (
    <DashboardShell
      role="company"
      title="Organization Verification"
      subtitle="KYB domain and signatory verification governing your official offer issuer status."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="KYB Verification Checklist"
            description="Complete domain, registry, and signatory checks for TrustOps review."
            action={
              <Badge tone={isVerified ? 'emerald' : 'amber'}>
                {isVerified ? 'Verified' : org.kybStatus.replace('_', ' ')}
              </Badge>
            }
          />
          <div className="mt-5 space-y-3">
            {checks.map((c) => (
              <div
                key={c.title}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4"
              >
                <div className="flex items-start gap-3">
                  {c.passed ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">{c.detail}</p>
                  </div>
                </div>
                <Badge tone={c.passed ? 'emerald' : 'amber'}>
                  {c.passed ? 'Submitted' : 'Pending'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Organization Profile" />
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2.5">
              <dt className="text-slate-500">Organization</dt>
              <dd className="font-semibold text-slate-900">{org.name}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2.5">
              <dt className="text-slate-500">Primary Domain</dt>
              <dd className="inline-flex items-center gap-1 font-mono text-xs text-slate-800">
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                {org.domain}
              </dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2.5">
              <dt className="text-slate-500">Industry</dt>
              <dd className="text-slate-800">{org.industry}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Company Size</dt>
              <dd className="text-slate-800">{org.sizeBand} employees</dd>
            </div>
          </dl>

          <Button
            variant="outline"
            className="mt-6 w-full"
            leftIcon={<ShieldCheck className="h-4 w-4 text-blue-600" />}
            onClick={async () => {
              if (!isDemoMode && submitCompanyKyb) {
                await submitCompanyKyb();
                return;
              }
              await updateOrganizationStatus(org.id, 'verified_demo', 'Re-ran simulated KYB check');
              pushToast({ title: 'Simulated KYB re-check complete', tone: 'success' });
            }}
          >
            {isDemoMode ? 'Re-run Simulated KYB Check' : 'Submit KYB Evidence for Admin Review'}
          </Button>
        </Card>
      </div>
    </DashboardShell>
  );
};
