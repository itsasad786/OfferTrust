import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  FlaskConical,
  Loader2,
  ShieldAlert,
  UploadCloud,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useWorkspaceNavigate } from '../../hooks/useWorkspaceNavigate';
import { PdfExtractPreview, useOfferTrust } from '../../store/offerTrustContext';
import { OfferRecord, WorkMode } from '../../types/domain';
import { formatCurrency } from '../../utils/formatters';

export const CandidateUploadOffer: React.FC = () => {
  const {
    isDemoMode,
    state,
    currentUser,
    createOffer,
    extractOfferPdf,
    uploadCandidateOfferPdf,
    pushToast,
  } = useOfferTrust();
  const navigate = useWorkspaceNavigate();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState(
    isDemoMode ? 'VantaScale_Senior_Offer_Letter.pdf' : ''
  );
  const [fileSizeKb, setFileSizeKb] = useState(isDemoMode ? 296 : 0);
  const [extractPreview, setExtractPreview] = useState<PdfExtractPreview | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [companyId, setCompanyId] = useState(state.organizations[0]?.id ?? '');
  const [roleTitle, setRoleTitle] = useState(isDemoMode ? 'Senior Platform Engineer' : '');
  const [department, setDepartment] = useState(isDemoMode ? 'Infrastructure' : 'Engineering');
  const [level, setLevel] = useState(isDemoMode ? 'L5 / Senior' : 'L5');
  const [location, setLocation] = useState(isDemoMode ? 'San Francisco, CA' : 'Remote');
  const [workMode, setWorkMode] = useState<WorkMode>('Hybrid');
  const [baseSalary, setBaseSalary] = useState(isDemoMode ? 210000 : 180000);
  const [annualBonus, setAnnualBonus] = useState(isDemoMode ? 25000 : 0);
  const [equityTotal, setEquityTotal] = useState(isDemoMode ? 280000 : 0);
  const [signingBonus, setSigningBonus] = useState(isDemoMode ? 20000 : 0);
  const [startDate, setStartDate] = useState('2027-02-01');
  const [expiresAt, setExpiresAt] = useState('2027-06-30');
  const [attestConsent, setAttestConsent] = useState(false);
  const [createdOffer, setCreatedOffer] = useState<OfferRecord | null>(null);

  const selectedOrg =
    state.organizations.find((o) => o.id === companyId) ?? state.organizations[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setFileName(file.name);
    setFileSizeKb(Math.max(1, Math.round(file.size / 1024)));
    setExtractPreview(null);
  };

  const handleProceedToDetails = async () => {
    if (isDemoMode) {
      setStep(2);
      return;
    }
    if (!selectedFile || !extractOfferPdf) {
      pushToast({
        title: 'PDF required',
        description: 'Please select a PDF offer letter to extract and verify.',
        tone: 'warning',
      });
      return;
    }
    setExtracting(true);
    try {
      const preview = await extractOfferPdf(selectedFile);
      setExtractPreview(preview);
      if (preview.claims.roleTitle && !roleTitle) setRoleTitle(preview.claims.roleTitle);
      if (preview.claims.baseSalary) setBaseSalary(preview.claims.baseSalary);
      if (preview.claims.annualBonus) setAnnualBonus(preview.claims.annualBonus);
      if (preview.claims.equityTotal) setEquityTotal(preview.claims.equityTotal);
      if (preview.claims.signingBonus) setSigningBonus(preview.claims.signingBonus);
      if (preview.claims.startDate) setStartDate(preview.claims.startDate);
      if (preview.claims.expiresAt) setExpiresAt(preview.claims.expiresAt);
      if (preview.claims.companyName) {
        const matched = state.organizations.find((o) =>
          o.name.toLowerCase().includes(preview.claims.companyName!.toLowerCase())
        );
        if (matched) setCompanyId(matched.id);
      }
      setStep(2);
    } catch (err) {
      pushToast({
        title: 'PDF extraction failed',
        description: err instanceof Error ? err.message : 'Invalid PDF document',
        tone: 'error',
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedOrg) return;

    if (isDemoMode) {
      const candidate = currentUser.role === 'candidate' ? currentUser : state.users[0];
      const offer = await createOffer({
        candidateName: candidate.name,
        candidateEmail: candidate.email,
        companyId: selectedOrg.id,
        companyName: selectedOrg.name,
        companyDomain: selectedOrg.domain,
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
        clauses: [`Uploaded PDF: ${fileName} (Pending Employer Confirmation in Demo Sandbox)`],
        source: 'candidate_uploaded',
        pdfFileName: fileName,
        pdfFileSizeKb: fileSizeKb,
      });
      setCreatedOffer(offer);
      setStep(4);
      return;
    }

    if (!selectedFile || !uploadCandidateOfferPdf) return;
    setUploading(true);
    setUploadProgress(10);
    try {
      const offer = await uploadCandidateOfferPdf(
        selectedFile,
        {
          companyId: selectedOrg.id,
          companyName: selectedOrg.name,
          companyDomain: selectedOrg.domain,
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
          clauses: [`Uploaded PDF: ${selectedFile.name}`],
        },
        setUploadProgress
      );
      setCreatedOffer(offer);
      setStep(4);
    } catch (err) {
      pushToast({
        title: 'Offer submission failed',
        description: err instanceof Error ? err.message : 'Please check your fields and PDF.',
        tone: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const steps = [
    { num: 1, label: 'Upload PDF' },
    { num: 2, label: 'Review Extraction' },
    { num: 3, label: 'Consent & Submit' },
    { num: 4, label: 'Queued' },
  ];

  return (
    <DashboardShell
      role="candidate"
      title="Upload Offer Letter"
      subtitle="Submit a PDF offer letter to extract terms, compute its SHA-256 fingerprint, and request employer confirmation."
    >
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 grid grid-cols-4 gap-2">
          {steps.map((s) => (
            <div
              key={s.num}
              className={`rounded-xl border px-3 py-2.5 text-center transition-colors ${
                step === s.num
                  ? 'border-blue-600 bg-blue-50/70 text-blue-800'
                  : step > s.num
                    ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-400'
              }`}
            >
              <p className="text-[11px] font-semibold">Step {s.num}</p>
              <p className="truncate text-xs font-medium">{s.label}</p>
            </div>
          ))}
        </div>

        <Card padding="lg">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Select Offer Letter PDF</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {isDemoMode
                    ? 'Choose a local PDF or use the preloaded sample document to test the upload flow.'
                    : 'Upload your genuine PDF offer letter (up to 10 MB). OfferTrust extracts text/OCR, generates a SHA-256 hash, and checks for duplicates.'}
                </p>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/30">
                <UploadCloud className="h-9 w-9 text-blue-600" />
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Drop your PDF offer letter here, or click to browse
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  PDF format only (%PDF- magic-byte validated) · Stored in private access-controlled storage
                </p>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {fileName && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{fileName}</p>
                      <p className="text-xs text-slate-500">{fileSizeKb} KB · Ready for extraction</p>
                    </div>
                  </div>
                  <Badge tone="amber">Pending Verification</Badge>
                </div>
              )}

              <div className="flex justify-end">
                <Button
                  disabled={extracting || (!isDemoMode && !selectedFile)}
                  onClick={handleProceedToDetails}
                  rightIcon={
                    extracting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowRight className="h-4 w-4" />
                    )
                  }
                >
                  {extracting ? 'Extracting PDF & SHA-256...' : 'Extract & Review Details'}
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Review Extracted & Claimed Parameters
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Confirm the structured fields extracted from your PDF before submitting for employer confirmation.
                </p>
              </div>

              {extractPreview && (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      Extraction Engine: {extractPreview.extractionMethod} ({extractPreview.pageCount} page
                      {extractPreview.pageCount === 1 ? '' : 's'})
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      SHA-256: {extractPreview.sha256Hash.slice(0, 16)}...
                    </span>
                  </div>
                  {extractPreview.exactDuplicateOfferCode && (
                    <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        Exact SHA-256 duplicate detected on offer{' '}
                        <strong>{extractPreview.exactDuplicateOfferCode}</strong>. Submission will be flagged for review.
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Issuing Company
                  </label>
                  <select
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    {state.organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.domain})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Role Title</label>
                  <input
                    type="text"
                    required
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Senior Platform Engineer"
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Level</label>
                  <input
                    type="text"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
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
                  <label className="block text-xs font-medium text-slate-700">
                    Base Salary (USD)
                  </label>
                  <input
                    type="number"
                    value={baseSalary}
                    onChange={(e) => setBaseSalary(Number(e.target.value))}
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Annual Target Bonus (USD)
                  </label>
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
                  <label className="block text-xs font-medium text-slate-700">Target Start Date</label>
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

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button
                  variant="outline"
                  onClick={() => setStep(1)}
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                >
                  Back
                </Button>
                <Button
                  disabled={!roleTitle.trim()}
                  onClick={() => setStep(3)}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Review Submission
                </Button>
              </div>
            </div>
          )}

          {step === 3 && selectedOrg && (
            <div className="space-y-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div>
                    <h3 className="text-sm font-semibold text-amber-900">
                      {isDemoMode ? 'Demo Sandbox Verification Notice' : 'Independent Issuer Confirmation Required'}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-amber-800">
                      {isDemoMode
                        ? 'Uploaded documents enter as Pending Employer Confirmation (Demo).'
                        : 'Uploaded PDFs enter as Pending Verification. Automated checks compute SHA-256 fingerprints and detect discrepancies, while final Verified status requires independent confirmation by the issuing organization.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-sm">
                <div className="flex justify-between px-4 py-3">
                  <span className="text-slate-500">PDF Document</span>
                  <span className="font-medium text-slate-900">{fileName}</span>
                </div>
                <div className="flex justify-between px-4 py-3">
                  <span className="text-slate-500">Employer & Role</span>
                  <span className="font-medium text-slate-900">
                    {selectedOrg.name} — {roleTitle}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-3">
                  <span className="text-slate-500">Claimed Compensation</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatCurrency(baseSalary)} base · {formatCurrency(equityTotal)} equity
                  </span>
                </div>
              </div>

              {uploading && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Uploading & running verification checks...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${uploadProgress}%` }}
                      className="h-full rounded-full bg-blue-600 transition-all duration-200"
                    />
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4">
                <input
                  type="checkbox"
                  checked={attestConsent}
                  onChange={(e) => setAttestConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span className="text-xs leading-relaxed text-slate-600">
                  I attest that these offer details are accurate and consent to sharing them with{' '}
                  {selectedOrg.name} for independent issuer confirmation.
                </span>
              </label>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button
                  variant="outline"
                  disabled={uploading}
                  onClick={() => setStep(2)}
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                >
                  Edit Details
                </Button>
                <Button disabled={!attestConsent || uploading} onClick={handleSubmit}>
                  {uploading ? 'Submitting...' : 'Submit for Employer Confirmation'}
                </Button>
              </div>
            </div>
          )}

          {step === 4 && createdOffer && (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                Offer Submitted for Verification
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Record <span className="font-mono font-medium">{createdOffer.id}</span> is now
                queued as <strong>{createdOffer.verificationStatus}</strong>.
              </p>

              {isDemoMode && (
                <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600">
                  <FlaskConical className="h-3.5 w-3.5 text-blue-600" />
                  Tip: Switch to the Company workspace to confirm or flag this submission!
                </div>
              )}

              <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
                <Button variant="outline" onClick={() => navigate('/candidate/offers')}>
                  View in My Offers
                </Button>
                <Button onClick={() => navigate('/candidate/passport')}>
                  Inspect Offer Passport
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
};
