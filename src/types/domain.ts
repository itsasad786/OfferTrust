export type UserRole = 'candidate' | 'hr' | 'company' | 'admin';

export type VerificationStatus =
  | 'Verified'
  | 'Pending Verification'
  | 'Rejected'
  | 'Expired'
  | 'issuer_attested_demo'
  | 'simulated_match_demo'
  | 'pending_employer_demo'
  | 'discrepancy_flagged_demo'
  | 'revoked_demo';

export type OfferLifecycleStatus =
  | 'active'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'under_review'
  | 'revoked';

export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';

export interface CompensationPackage {
  baseSalary: number;
  annualBonus: number;
  equityTotal: number;
  equityVestingYears: number;
  signingBonus: number;
  currency: 'USD';
}

export interface OfferTimelineEvent {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: UserRole | 'system';
  action: string;
  note?: string;
}

export interface OfferRecord {
  id: string;
  offerCode?: string;
  passportToken: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  companyId: string;
  companyName: string;
  companyDomain: string;
  roleTitle: string;
  department: string;
  level: string;
  location: string;
  workMode: WorkMode;
  employmentType: 'Full-Time' | 'Contract';
  compensation: CompensationPackage;
  issuedAt: string;
  startDate: string;
  expiresAt: string;
  source: 'company_issued' | 'candidate_uploaded';
  documentId?: string;
  pdfFileName?: string;
  pdfFileSizeKb?: number;
  extractionMethod?: string;
  simulatedDocHash: string;
  sha256Hash?: string;
  passportSignature?: string;
  signatureValid?: boolean;
  anomalyFindings?: { code: string; severity: string; message: string }[];
  aiAdvisory?: {
    configured: boolean;
    advisoryOnly: boolean;
    provider?: string;
    summary: string;
    riskSignals: string[];
  } | null;
  verificationStatus: VerificationStatus;
  lifecycleStatus: OfferLifecycleStatus;
  clauses: string[];
  timeline: OfferTimelineEvent[];
}

export interface AccessGrant {
  id: string;
  organizationName: string;
  requesterName: string;
  requesterEmail: string;
  grantedAt: string;
  expiresAt: string;
  scope: ('identity' | 'offer_validity' | 'compensation' | 'dates')[];
  status: 'active' | 'revoked' | 'expired';
}

export interface ConsentSettings {
  candidateId: string;
  showEmployerAndRole: boolean;
  showBaseSalary: boolean;
  showBonusAndEquity: boolean;
  showSigningBonus: boolean;
  showStartDates: boolean;
  allowHrDirectorySearch: boolean;
  linkExpiryDays: 7 | 30 | 90;
  requireEmailBeforeView: boolean;
  grants: AccessGrant[];
}

export interface VerificationRequest {
  id: string;
  offerId: string;
  passportToken: string;
  candidateId: string;
  candidateName: string;
  companyName: string;
  roleTitle: string;
  requestedByOrg: string;
  requestedByHr: string;
  requestedAt: string;
  priority: 'Standard' | 'Urgent';
  status: 'pending' | 'verified' | 'matched_demo' | 'clarification_needed' | 'flagged' | 'rejected';
  notes: string;
}

export interface VerificationLog {
  id: string;
  offerId: string;
  passportToken: string;
  candidateId: string;
  candidateName: string;
  verifierOrg: string;
  verifierName: string;
  checkedAt: string;
  scopeAccessed: string[];
  outcome: 'Simulated Match (Demo)' | 'Consent Restricted' | 'Discrepancy Noted (Demo)' | 'Pending Confirmation';
}

export interface FraudAlert {
  id: string;
  offerId: string;
  candidateName: string;
  companyName: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  reason: string;
  claimedSummary: string;
  referenceSummary: string;
  detectedAt: string;
  reportedBy: string;
  status: 'open' | 'escalated' | 'dismissed' | 'resolved';
}

export interface InvestigationCase {
  id: string;
  fraudAlertId?: string;
  offerId?: string;
  subjectName: string;
  subjectType: 'Offer Document' | 'Organization' | 'Candidate Account';
  severity: 'Medium' | 'High' | 'Critical';
  assignedTo: string;
  openedAt: string;
  status: 'open' | 'in_review' | 'resolved_fraud' | 'resolved_cleared';
  summary: string;
  notes: {
    id: string;
    author: string;
    timestamp: string;
    content: string;
  }[];
}

export interface BlacklistEntry {
  id: string;
  entityValue: string;
  entityType: 'Domain' | 'Document Hash' | 'Organization' | 'Account';
  reason: string;
  severity: 'High' | 'Critical';
  addedBy: string;
  addedAt: string;
  status: 'active' | 'lifted';
}

export interface AppealRecord {
  id: string;
  caseId: string;
  appellantName: string;
  appellantRole: UserRole;
  submittedAt: string;
  statement: string;
  evidenceFile?: string;
  status: 'pending' | 'upheld' | 'overturned';
  decisionNote?: string;
}

export interface Organization {
  id: string;
  name: string;
  domain: string;
  industry: string;
  hqLocation: string;
  sizeBand: string;
  kybStatus: 'verified' | 'verified_demo' | 'pending_review' | 'info_requested' | 'suspended';
  domainDnsCheck: boolean;
  registryCheck: boolean;
  signatoryVerified: boolean;
  authorizedSignatory: string;
  joinedAt: string;
  offersIssuedCount: number;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  organizationId?: string;
  organizationName?: string;
  location: string;
  status: 'active' | 'suspended';
  avatarInitials: string;
  workAuthDemo?: string;
  joinedAt: string;
}

export interface NotificationItem {
  id: string;
  targetRole: UserRole;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  category: 'verification' | 'offer' | 'consent' | 'security';
  linkTo: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole | 'system';
  organization?: string;
  action: string;
  resourceType: 'Offer' | 'Consent' | 'Organization' | 'User' | 'FraudAlert' | 'Case' | 'Blacklist' | 'Appeal';
  resourceId: string;
  details: string;
}

export interface DemoStoreState {
  currentUserId: string;
  users: UserAccount[];
  organizations: Organization[];
  offers: OfferRecord[];
  consents: Record<string, ConsentSettings>;
  verificationRequests: VerificationRequest[];
  verificationLogs: VerificationLog[];
  fraudAlerts: FraudAlert[];
  investigationCases: InvestigationCase[];
  blacklist: BlacklistEntry[];
  appeals: AppealRecord[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
}
