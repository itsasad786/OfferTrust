import React, { useState } from 'react';
import { CheckCircle2, FilePlus2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { useOfferTrust } from '../../store/offerTrustContext';
import { WorkMode } from '../../types/domain';
import { formatCurrency } from '../../utils/formatters';

export const CompanyIssueOffer: React.FC = () => {
  const { isDemoMode, state, currentUser, createOffer } = useOfferTrust();
  const navigate = useWorkspaceNavigate();

  const companyId = currentUser.organizationId ?? state.organizations[0]?.id ?? '';
  const org = state.organizations.find((o) => o.id === companyId) ?? state.organizations[0];

  const [candidateName, setCandidateName] = useState(isDemoMode ? 'Maya Lin' : '');
  const [candidateEmail, setCandidateEmail] = useState(
    isDemoMode ? 'maya.lin@demo.offertrust.dev' : ''
  );
  const [roleTitle, setRoleTitle] = useState('Principal Distributed Systems Engineer');
  const [department, setDepartment] = useState('Platform Engineering');
  const [level, setLevel] = useState('L7 / Principal');
  const [location, setLocation] = useState('San Francisco, CA');
  const [workMode, setWorkMode] = useState<WorkMode>('Hybrid');
  const [baseSalary, setBaseSalary] = useState(255000);
  const [annualBonus, setAnnualBonus] = useState(40000);
  const [equityTotal, setEquityTotal] = useState(520000);
  const [signingBonus, setSigningBonus] = useState(35000);
  const [startDate, setStartDate] = useState('2027-02-15');
  const [expiresAt, setExpiresAt] = useState('2026-12-30');
  const [clauseNote, setClauseNote] = useState(
    '4-year RSU schedule with 25% 1-year cliff; $35k sign-on bonus on first paycheck'
  );
  const [confirmOpen, setConfirmOpen] = useState(false);

  const annualizedTotal =
    Number(baseSalary) + Number(annualBonus) + Math.round(Number(equityTotal) / 4);

  const handlePublish = async () => {
    await createOffer({
      candidateName,
      candidateEmail,
      companyId: org.id,
      companyName: org.name,
      companyDomain: org.domain,
      roleTitle,
      department,
      level,
      location,
      workMode,
      employmentType: 'Full-Time',
      baseSalary: Number(baseSalary) || 0,
      annualBonus: Number(annualBonus) || 0,
      equityTotal: Number(equityTotal) || 0,
      equityVestingYears: 4,
      signingBonus: Number(signingBonus) || 0,
      startDate,
      expiresAt,
      clauses: clauseNote
        .split(';')
        .map((c) => c.trim())
        .filter(Boolean),
      source: 'company_issued',
      pdfFileName: `${org.name.replace(/\s+/g, '')}_Offer_${candidateName.replace(/\s+/g, '')}.pdf`,
      pdfFileSizeKb: 264,
    });
    navigate('/company/offers');
  };

  return (
    <DashboardShell
      role="company"
      title="Issue New Offer"
      subtitle={`Create a structured offer record as ${org.name} (immediately visible in Candidate's My Offers).`}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8" padding="lg">
          <CardHeader
            title="Offer & Compensation Builder"
            description={
              isDemoMode
                ? 'Structured terms generate a simulated Offer Passport token upon issuance.'
                : 'Generates an official PDF offer letter and cryptographically signed QR Passport upon issuance.'
            }
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmOpen(true);
            }}
            className="mt-6 space-y-5"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Candidate Name</label>
                <input
                  type="text"
                  required
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Candidate Email</label>
                <input
                  type="email"
                  required
                  value={candidateEmail}
                  onChange={(e) => setCandidateEmail(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Role Title</label>
                <input
                  type="text"
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Department & Level</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="min-h-10 flex-1 rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="min-h-10 w-28 rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Work Mode</label>
                <select
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="Hybrid">Hybrid</option>
                  <option value="Remote">Remote</option>
                  <option value="On-site">On-site</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Base Salary (USD)</label>
                <input
                  type="number"
                  required
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(Number(e.target.value))}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Annual Bonus (USD)</label>
                <input
                  type="number"
                  value={annualBonus}
                  onChange={(e) => setAnnualBonus(Number(e.target.value))}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  4-Yr Equity Total (USD)
                </label>
                <input
                  type="number"
                  value={equityTotal}
                  onChange={(e) => setEquityTotal(Number(e.target.value))}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Signing Bonus (USD)
                </label>
                <input
                  type="number"
                  value={signingBonus}
                  onChange={(e) => setSigningBonus(Number(e.target.value))}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Offer Expiry</label>
                <input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Key Clauses (semicolon-separated)
              </label>
              <textarea
                rows={2}
                value={clauseNote}
                onChange={(e) => setClauseNote(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" leftIcon={<FilePlus2 className="h-4 w-4" />}>
                {isDemoMode ? 'Review & Issue Offer (Demo)' : 'Review & Issue Offer'}
              </Button>
            </div>
          </form>
        </Card>

        {/* Live Offer Letter Summary Preview */}
        <Card className="lg:col-span-4">
          <CardHeader
            title="Live Summary Preview"
            description={
              isDemoMode ? 'Demo Sandbox Issuer Attested' : 'Official PDF & Signed Passport'
            }
          />
          <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <p className="font-semibold text-slate-900">{org.name}</p>
            <p className="text-slate-600">
              To: <strong className="text-slate-900">{candidateName}</strong> ({candidateEmail})
            </p>
            <p className="text-slate-600">
              Role: <strong className="text-slate-900">{roleTitle}</strong> · {level}
            </p>
            <div className="border-t border-slate-200 pt-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Base</span>
                <span className="tabular-nums font-medium">{formatCurrency(baseSalary)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Annualized Total</span>
                <span className="tabular-nums font-semibold text-blue-700">
                  {formatCurrency(annualizedTotal)}/yr
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 pt-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {isDemoMode
                  ? 'Issues as Issuer Attested (Demo Data)'
                  : org?.kybStatus === 'verified'
                    ? 'Issues as Verified Official Offer'
                    : 'Issues as Pending Verification (awaiting KYB)'}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={`Issue offer to ${candidateName}?`}
        description={
          isDemoMode
            ? `This creates a new Issuer Attested (Demo Data) offer for ${roleTitle} (${formatCurrency(
                annualizedTotal
              )}/yr annualized) in the sandbox.`
            : `This generates an official PDF offer letter and signed QR Passport for ${roleTitle} (${formatCurrency(
                annualizedTotal
              )}/yr annualized).`
        }
        confirmLabel="Issue Offer"
        onConfirm={handlePublish}
      />
    </DashboardShell>
  );
};
