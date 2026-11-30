import React, { useState } from 'react';
import { Eye, Plus, ShieldOff } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useOfferTrust } from '../../store/offerTrustContext';
import { AccessGrant, ConsentSettings } from '../../types/domain';
import { formatDateShort } from '../../utils/formatters';

export const CandidateSharing: React.FC = () => {
  const {
    isDemoMode,
    state,
    currentUser,
    updateConsentSettings,
    revokeAccessGrant,
    grantOrganizationAccess,
  } = useOfferTrust();

  const candidateId = currentUser.role === 'candidate' ? currentUser.id : 'usr-cand-1';
  const consent = state.consents[candidateId];

  const [revokeTarget, setRevokeTarget] = useState<AccessGrant | null>(null);
  const [orgName, setOrgName] = useState('');
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');

  if (!consent) return null;

  const toggleField = (field: keyof ConsentSettings, value: boolean) => {
    updateConsentSettings(candidateId, { [field]: value });
  };

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || !reqName.trim() || !reqEmail.trim()) return;
    await grantOrganizationAccess(candidateId, orgName.trim(), reqName.trim(), reqEmail.trim());
    setOrgName('');
    setReqName('');
    setReqEmail('');
  };

  const toggleRows: { key: keyof ConsentSettings; title: string; desc: string; value: boolean }[] = [
    {
      key: 'showEmployerAndRole',
      title: 'Employer & Role Title',
      desc: 'Allow passport viewers to see issuing company name and role title.',
      value: consent.showEmployerAndRole,
    },
    {
      key: 'showBaseSalary',
      title: 'Base Salary',
      desc: 'Expose annual base salary figure on your Offer Passport and HR lookups.',
      value: consent.showBaseSalary,
    },
    {
      key: 'showBonusAndEquity',
      title: 'Target Bonus & Equity Grant',
      desc: 'Include annual bonus and 4-year equity grant amounts.',
      value: consent.showBonusAndEquity,
    },
    {
      key: 'showSigningBonus',
      title: 'Signing Bonus',
      desc: 'Disclose one-time sign-on cash compensation.',
      value: consent.showSigningBonus,
    },
    {
      key: 'showStartDates',
      title: 'Target Start & Expiration Dates',
      desc: 'Show start date and offer acceptance deadline.',
      value: consent.showStartDates,
    },
    {
      key: 'allowHrDirectorySearch',
      title: 'Allow HR Directory Discovery',
      desc: 'Let verified HR teams look up your profile in Candidate Search.',
      value: consent.allowHrDirectorySearch,
    },
    {
      key: 'requireEmailBeforeView',
      title: 'Require Verifier Email Gate',
      desc: 'Prompt public QR link viewers for their work email before revealing terms.',
      value: consent.requireEmailBeforeView,
    },
  ];

  return (
    <DashboardShell
      role="candidate"
      title="Sharing & Consent"
      subtitle="Control exact compensation field visibility and manage organization access grants."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Granular Field Permissions"
            description="Changes apply immediately to your QR Offer Passport preview and HR searches."
          />
          <div className="mt-5 divide-y divide-slate-100">
            {toggleRows.map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <p className="text-sm font-medium text-slate-900">{row.title}</p>
                  <p className="text-xs text-slate-500">{row.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={row.value}
                  onClick={() => toggleField(row.key, !row.value)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-150 ${
                    row.value ? 'bg-blue-600' : 'bg-slate-200'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-150 ${
                      row.value ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-xs font-medium text-slate-700">Default Passport Link Expiry</span>
            <div className="flex gap-2">
              {([7, 30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => updateConsentSettings(candidateId, { linkExpiryDays: days })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    consent.linkExpiryDays === days
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {days} days
                </button>
              ))}
            </div>
          </div>
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader
              title="Grant Direct Org Access"
              description="Issue a 30-day consent grant to a recruiting team."
            />
            <form onSubmit={handleGrant} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder={isDemoMode ? 'Organization (e.g. Stripe Demo)' : 'Organization (e.g. Stripe)'}
                className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                required
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                placeholder="Recruiter / HR Name"
                className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="email"
                required
                value={reqEmail}
                onChange={(e) => setReqEmail(e.target.value)}
                placeholder={isDemoMode ? 'recruiter@company.demo' : 'recruiter@company.com'}
                className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
              />
              <Button type="submit" className="w-full" leftIcon={<Plus className="h-4 w-4" />}>
                Add Access Grant
              </Button>
            </form>
          </Card>

          <Card>
            <CardHeader
              title="Organization Access Grants"
              description="Revoke an organization's passport access anytime."
            />
            <div className="mt-4 space-y-3">
              {consent.grants.length === 0 ? (
                <p className="text-xs text-slate-500">No organization access grants yet.</p>
              ) : (
                consent.grants.map((grant) => (
                  <div
                    key={grant.id}
                    className="rounded-xl border border-slate-200 p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {grant.organizationName}
                        </p>
                        <p className="text-slate-500">
                          {grant.requesterName} · {grant.requesterEmail}
                        </p>
                      </div>
                      <Badge
                        tone={
                          grant.status === 'active'
                            ? 'emerald'
                            : grant.status === 'revoked'
                              ? 'rose'
                              : 'slate'
                        }
                      >
                        {grant.status}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Eye className="h-3.5 w-3.5" />
                        Expires {formatDateShort(grant.expiresAt)}
                      </span>
                      {grant.status === 'active' && (
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<ShieldOff className="h-3.5 w-3.5 text-rose-600" />}
                          onClick={() => setRevokeTarget(grant)}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        tone="danger"
        title={`Revoke access for ${revokeTarget?.organizationName}?`}
        description="They will no longer be able to view your consented Offer Passport fields."
        confirmLabel="Revoke Access"
        onConfirm={() => {
          if (revokeTarget) revokeAccessGrant(candidateId, revokeTarget.id);
        }}
      />
    </DashboardShell>
  );
};
