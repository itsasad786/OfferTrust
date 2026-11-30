import { createContext, useContext } from 'react';
import {
  BlacklistEntry,
  ConsentSettings,
  DemoStoreState,
  FraudAlert,
  InvestigationCase,
  OfferLifecycleStatus,
  OfferRecord,
  Organization,
  UserAccount,
  UserRole,
  VerificationRequest,
  VerificationStatus,
} from '../types/domain';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export interface NewOfferInput {
  candidateName: string;
  candidateEmail: string;
  companyId: string;
  companyName: string;
  companyDomain: string;
  roleTitle: string;
  department: string;
  level: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site';
  employmentType: 'Full-Time' | 'Contract';
  baseSalary: number;
  annualBonus: number;
  equityTotal: number;
  equityVestingYears: number;
  signingBonus: number;
  startDate: string;
  expiresAt: string;
  clauses: string[];
  source: 'company_issued' | 'candidate_uploaded';
  pdfFileName?: string;
  pdfFileSizeKb?: number;
}

export interface PdfExtractPreview {
  fileName: string;
  fileSizeKb: number;
  sha256Hash: string;
  extractionMethod: string;
  pageCount: number;
  claims: {
    companyName?: string;
    roleTitle?: string;
    baseSalary?: number;
    annualBonus?: number;
    equityTotal?: number;
    signingBonus?: number;
    startDate?: string;
    expiresAt?: string;
  };
  textPreview: string;
  exactDuplicateOfferCode: string | null;
}

export interface OfferTrustContextValue {
  isDemoMode: boolean;
  isLoading: boolean;
  authInitialized: boolean;
  authenticatedUser: UserAccount | null;
  state: DemoStoreState;
  currentUser: UserAccount;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  resetDemoData: () => void;
  switchRole: (role: UserRole) => UserAccount;
  loginAsEmail: (email: string) => UserAccount | null;
  loginWithCredentials?: (email: string, password: string) => Promise<UserAccount>;
  logoutLive?: () => Promise<void>;
  registerAccount: (input: {
    name: string;
    email: string;
    password?: string;
    role: UserRole;
    title: string;
    organizationName?: string;
    organizationDomain?: string;
    location: string;
  }) => UserAccount | Promise<UserAccount>;
  updateProfile: (patch: Partial<UserAccount>) => void | Promise<void>;

  // Candidate & Offer Actions
  createOffer: (input: NewOfferInput) => Promise<OfferRecord>;
  extractOfferPdf?: (file: File) => Promise<PdfExtractPreview>;
  uploadCandidateOfferPdf?: (
    file: File,
    input: Omit<NewOfferInput, 'source' | 'candidateName' | 'candidateEmail'>,
    onProgress?: (pct: number) => void
  ) => Promise<OfferRecord>;
  downloadOfferPdf?: (documentId: string, fileName?: string) => Promise<void>;
  updateOfferLifecycle: (offerId: string, status: OfferLifecycleStatus, note?: string) => Promise<void>;
  updateOfferVerification: (
    offerId: string,
    verificationStatus: VerificationStatus,
    note: string
  ) => Promise<void>;
  confirmSubmittedOffer?: (
    offerId: string,
    decision: 'verify' | 'reject',
    note: string
  ) => Promise<void>;
  updateConsentSettings: (candidateId: string, patch: Partial<ConsentSettings>) => Promise<void>;
  revokeAccessGrant: (candidateId: string, grantId: string) => Promise<void>;
  grantOrganizationAccess: (
    candidateId: string,
    orgName: string,
    requesterName: string,
    requesterEmail: string
  ) => Promise<void>;
  recordPassportCheck: (offerId: string, verifierOrg: string, verifierName: string) => Promise<void>;

  // HR Actions
  createVerificationRequest: (input: {
    offerId: string;
    priority: 'Standard' | 'Urgent';
    notes: string;
  }) => Promise<VerificationRequest>;
  updateVerificationRequestStatus: (
    requestId: string,
    status: VerificationRequest['status'],
    note?: string
  ) => Promise<void>;
  createFraudAlert: (input: {
    offerId: string;
    severity: FraudAlert['severity'];
    reason: string;
    claimedSummary: string;
    referenceSummary: string;
  }) => Promise<FraudAlert>;
  escalateFraudAlert: (alertId: string) => Promise<InvestigationCase>;
  dismissFraudAlert: (alertId: string) => Promise<void>;

  // Admin Actions
  updateOrganizationStatus: (
    orgId: string,
    status: Organization['kybStatus'],
    note?: string
  ) => Promise<void>;
  submitCompanyKyb?: () => Promise<void>;
  toggleUserStatus: (userId: string) => Promise<void>;
  updateInvestigationCase: (
    caseId: string,
    status: InvestigationCase['status'],
    note?: string
  ) => Promise<void>;
  addBlacklistEntry: (input: {
    entityValue: string;
    entityType: BlacklistEntry['entityType'];
    reason: string;
    severity: BlacklistEntry['severity'];
  }) => Promise<BlacklistEntry>;
  toggleBlacklistStatus: (entryId: string) => Promise<void>;
  resolveAppeal: (
    appealId: string,
    decision: 'upheld' | 'overturned',
    decisionNote: string
  ) => Promise<void>;

  // Analytics from real DB
  liveAnalytics?: {
    companyAnalytics?: {
      totalOffers: number;
      acceptedCount: number;
      acceptanceRate: number;
      deptChartData: { label: string; value: number; secondaryValue?: number }[];
      monthlyTrend: { label: string; value: number }[];
    };
    adminThroughputTrend?: { label: string; value: number }[];
  };

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: UserRole) => void;
}

export const OfferTrustContext = createContext<OfferTrustContextValue | null>(null);

export function useOfferTrust(): OfferTrustContextValue {
  const ctx = useContext(OfferTrustContext);
  if (!ctx) throw new Error('useOfferTrust must be used inside an OfferTrust provider');
  return ctx;
}
