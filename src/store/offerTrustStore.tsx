import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createSeedData } from '../data/seedData';
import {
  BlacklistEntry,
  ConsentSettings,
  DemoStoreState,
  FraudAlert,
  InvestigationCase,
  NotificationItem,
  OfferLifecycleStatus,
  OfferRecord,
  Organization,
  UserAccount,
  UserRole,
  VerificationRequest,
  VerificationStatus,
  AuditLogEntry,
} from '../types/domain';
import { generateId, generateSimulatedHash } from '../utils/formatters';
import {
  NewOfferInput,
  OfferTrustContext,
  OfferTrustContextValue,
  ToastMessage,
  useOfferTrust,
} from './offerTrustContext';

export { useOfferTrust };

const STORAGE_KEY = 'offertrust_demo_store_v1';

function loadInitialState(): DemoStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStoreState;
      if (parsed && Array.isArray(parsed.offers) && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed
  }
  return createSeedData();
}

export const OfferTrustProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<DemoStoreState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateId('TST');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const currentUser = useMemo(() => {
    return state.users.find((u) => u.id === state.currentUserId) ?? state.users[0];
  }, [state.users, state.currentUserId]);

  const appendAudit = (
    prev: DemoStoreState,
    entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
  ): AuditLogEntry[] => [
    {
      ...entry,
      id: generateId('AUD'),
      timestamp: new Date().toISOString(),
    },
    ...prev.auditLogs,
  ];

  const appendNotification = (
    prev: DemoStoreState,
    item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>
  ): NotificationItem[] => [
    {
      ...item,
      id: generateId('NTF'),
      timestamp: new Date().toISOString(),
      read: false,
    },
    ...prev.notifications,
  ];

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    pushToast({
      title: 'Demo Sandbox reset',
      description: 'All offers, requests, consents, and investigations restored to seeded defaults.',
      tone: 'info',
    });
  }, [pushToast]);

  const switchRole = useCallback(
    (role: UserRole): UserAccount => {
      const target = state.users.find((u) => u.role === role) ?? state.users[0];
      setState((prev) => ({ ...prev, currentUserId: target.id }));
      pushToast({
        title: `Switched to ${role.toUpperCase()} workspace`,
        description: `Signed in as ${target.name} (Demo Sandbox)`,
        tone: 'info',
      });
      return target;
    },
    [state.users, pushToast]
  );

  const loginAsEmail = useCallback(
    (email: string): UserAccount | null => {
      const normalized = email.trim().toLowerCase();
      const match = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (!match) return null;
      setState((prev) => ({ ...prev, currentUserId: match.id }));
      pushToast({
        title: `Welcome back, ${match.name}`,
        description: `Entered ${match.role} workspace (Demo Sandbox).`,
        tone: 'success',
      });
      return match;
    },
    [state.users, pushToast]
  );

  const registerAccount = useCallback(
    (input: {
      name: string;
      email: string;
      role: UserRole;
      title: string;
      organizationName?: string;
      location: string;
    }): UserAccount => {
      const initials = input.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      const newUser: UserAccount = {
        id: generateId('usr'),
        name: input.name,
        email: input.email,
        role: input.role,
        title: input.title,
        organizationName: input.organizationName,
        location: input.location,
        status: 'active',
        avatarInitials: initials || 'OT',
        workAuthDemo: input.role === 'candidate' ? 'Verified Demo Profile' : undefined,
        joinedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        currentUserId: newUser.id,
        users: [newUser, ...prev.users],
        consents:
          input.role === 'candidate'
            ? {
                ...prev.consents,
                [newUser.id]: {
                  candidateId: newUser.id,
                  showEmployerAndRole: true,
                  showBaseSalary: true,
                  showBonusAndEquity: true,
                  showSigningBonus: false,
                  showStartDates: true,
                  allowHrDirectorySearch: true,
                  linkExpiryDays: 30,
                  requireEmailBeforeView: false,
                  grants: [],
                },
              }
            : prev.consents,
      }));
      pushToast({
        title: 'Demo account created',
        description: `Signed in as ${newUser.name} (${newUser.role}).`,
        tone: 'success',
      });
      return newUser;
    },
    [pushToast]
  );

  const updateProfile = useCallback(
    (patch: Partial<UserAccount>) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === prev.currentUserId ? { ...u, ...patch } : u)),
      }));
      pushToast({ title: 'Profile updated', tone: 'success' });
    },
    [pushToast]
  );

  const createOffer = useCallback(
    async (input: NewOfferInput): Promise<OfferRecord> => {
      const now = new Date().toISOString();
      const matchedCandidate = state.users.find(
        (u) =>
          u.role === 'candidate' &&
          (u.email.toLowerCase() === input.candidateEmail.toLowerCase() ||
            u.name.toLowerCase() === input.candidateName.toLowerCase())
      );
      const candidateId = matchedCandidate?.id ?? 'usr-cand-1';
      const offerId = `OFR-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const tokenSuffix = input.companyName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'ORG';
      const passportToken = `OT-PASS-${offerId.slice(-4)}-${tokenSuffix}`;
      const isCompanyIssued = input.source === 'company_issued';

      const newOffer: OfferRecord = {
        id: offerId,
        passportToken,
        candidateId,
        candidateName: input.candidateName,
        candidateEmail: input.candidateEmail,
        companyId: input.companyId,
        companyName: input.companyName,
        companyDomain: input.companyDomain,
        roleTitle: input.roleTitle,
        department: input.department,
        level: input.level,
        location: input.location,
        workMode: input.workMode,
        employmentType: input.employmentType,
        compensation: {
          baseSalary: input.baseSalary,
          annualBonus: input.annualBonus,
          equityTotal: input.equityTotal,
          equityVestingYears: input.equityVestingYears,
          signingBonus: input.signingBonus,
          currency: 'USD',
        },
        issuedAt: now,
        startDate: input.startDate,
        expiresAt: input.expiresAt,
        source: input.source,
        pdfFileName: input.pdfFileName,
        pdfFileSizeKb: input.pdfFileSizeKb,
        simulatedDocHash: generateSimulatedHash(`${offerId}-${input.candidateEmail}-${now}`),
        verificationStatus: isCompanyIssued ? 'issuer_attested_demo' : 'pending_employer_demo',
        lifecycleStatus: isCompanyIssued ? 'active' : 'under_review',
        clauses: input.clauses,
        timeline: [
          {
            id: generateId('evt'),
            timestamp: now,
            actor: currentUser.name,
            actorRole: currentUser.role,
            action: isCompanyIssued
              ? 'Issued structured offer record (Issuer Attested Demo)'
              : 'Uploaded offer PDF — Pending Employer Confirmation (Demo)',
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        offers: [newOffer, ...prev.offers],
        organizations: prev.organizations.map((org) =>
          org.id === input.companyId
            ? { ...org, offersIssuedCount: org.offersIssuedCount + 1 }
            : org
        ),
        notifications: appendNotification(prev, {
          targetRole: isCompanyIssued ? 'candidate' : 'company',
          title: isCompanyIssued
            ? `New offer issued by ${input.companyName}`
            : `Candidate uploaded offer awaiting confirmation`,
          message: isCompanyIssued
            ? `${input.roleTitle} (${offerId}) is now available in My Offers.`
            : `${input.candidateName} uploaded ${input.pdfFileName ?? 'an offer PDF'} naming ${input.companyName}.`,
          category: 'offer',
          linkTo: isCompanyIssued ? '/candidate/offers' : '/company/verify-submitted',
        }),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          organization: currentUser.organizationName,
          action: isCompanyIssued ? 'ISSUED_OFFER' : 'UPLOADED_OFFER_PDF',
          resourceType: 'Offer',
          resourceId: offerId,
          details: `${input.roleTitle} at ${input.companyName} for ${input.candidateName}.`,
        }),
      }));

      pushToast({
        title: isCompanyIssued ? 'Offer issued (Demo)' : 'Offer uploaded (Demo)',
        description: `${offerId} created with status ${
          isCompanyIssued ? 'Issuer Attested (Demo Data)' : 'Pending Employer Confirmation (Demo)'
        }.`,
        tone: 'success',
      });
      return newOffer;
    },
    [currentUser, state.users, pushToast]
  );

  const updateOfferLifecycle = useCallback(
    async (offerId: string, status: OfferLifecycleStatus, note?: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        offers: prev.offers.map((offer) =>
          offer.id === offerId
            ? {
                ...offer,
                lifecycleStatus: status,
                verificationStatus: status === 'revoked' ? 'revoked_demo' : offer.verificationStatus,
                timeline: [
                  ...offer.timeline,
                  {
                    id: generateId('evt'),
                    timestamp: now,
                    actor: currentUser.name,
                    actorRole: currentUser.role,
                    action: `Updated offer status to ${status.toUpperCase()}`,
                    note,
                  },
                ],
              }
            : offer
        ),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          organization: currentUser.organizationName,
          action: `OFFER_LIFECYCLE_${status.toUpperCase()}`,
          resourceType: 'Offer',
          resourceId: offerId,
          details: note ?? `Changed offer ${offerId} status to ${status}.`,
        }),
      }));
      pushToast({
        title: `Offer ${offerId} updated`,
        description: `Status set to ${status}.`,
        tone: status === 'revoked' ? 'warning' : 'success',
      });
    },
    [currentUser, pushToast]
  );

  const updateOfferVerification = useCallback(
    async (offerId: string, verificationStatus: VerificationStatus, note: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.offers.find((o) => o.id === offerId);
        return {
          ...prev,
          offers: prev.offers.map((offer) =>
            offer.id === offerId
              ? {
                  ...offer,
                  verificationStatus,
                  lifecycleStatus:
                    verificationStatus === 'discrepancy_flagged_demo'
                      ? 'under_review'
                      : offer.lifecycleStatus === 'under_review'
                        ? 'active'
                        : offer.lifecycleStatus,
                  timeline: [
                    ...offer.timeline,
                    {
                      id: generateId('evt'),
                      timestamp: now,
                      actor: currentUser.name,
                      actorRole: currentUser.role,
                      action: `Verification status changed to ${verificationStatus}`,
                      note,
                    },
                  ],
                }
              : offer
          ),
          notifications: target
            ? appendNotification(prev, {
                targetRole: 'candidate',
                title: `Offer verification update (${offerId})`,
                message: note,
                category: 'verification',
                linkTo: '/candidate/offers',
              })
            : prev.notifications,
          auditLogs: appendAudit(prev, {
            actorName: currentUser.name,
            actorRole: currentUser.role,
            organization: currentUser.organizationName,
            action: 'UPDATED_OFFER_VERIFICATION',
            resourceType: 'Offer',
            resourceId: offerId,
            details: `${verificationStatus}: ${note}`,
          }),
        };
      });
      pushToast({
        title: 'Verification status updated',
        description: note,
        tone: verificationStatus === 'discrepancy_flagged_demo' ? 'warning' : 'success',
      });
    },
    [currentUser, pushToast]
  );

  const updateConsentSettings = useCallback(
    async (candidateId: string, patch: Partial<ConsentSettings>) => {
      setState((prev) => {
        const existing = prev.consents[candidateId];
        if (!existing) return prev;
        return {
          ...prev,
          consents: {
            ...prev.consents,
            [candidateId]: { ...existing, ...patch },
          },
          auditLogs: appendAudit(prev, {
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'UPDATED_CONSENT_SETTINGS',
            resourceType: 'Consent',
            resourceId: candidateId,
            details: `Modified passport disclosure permissions: ${Object.keys(patch).join(', ')}`,
          }),
        };
      });
      pushToast({
        title: 'Sharing & consent saved',
        description: 'Public Offer Passport & HR views updated immediately.',
        tone: 'success',
      });
    },
    [currentUser, pushToast]
  );

  const revokeAccessGrant = useCallback(
    async (candidateId: string, grantId: string) => {
      setState((prev) => {
        const existing = prev.consents[candidateId];
        if (!existing) return prev;
        const target = existing.grants.find((g) => g.id === grantId);
        return {
          ...prev,
          consents: {
            ...prev.consents,
            [candidateId]: {
              ...existing,
              grants: existing.grants.map((g) =>
                g.id === grantId ? { ...g, status: 'revoked' } : g
              ),
            },
          },
          auditLogs: appendAudit(prev, {
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'REVOKED_ACCESS_GRANT',
            resourceType: 'Consent',
            resourceId: grantId,
            details: `Revoked passport access for ${target?.organizationName ?? grantId}.`,
          }),
        };
      });
      pushToast({
        title: 'Organization access revoked',
        tone: 'warning',
      });
    },
    [currentUser, pushToast]
  );

  const grantOrganizationAccess = useCallback(
    async (
      candidateId: string,
      orgName: string,
      requesterName: string,
      requesterEmail: string
    ) => {
      const now = new Date();
      const expiry = new Date(now.getTime() + 30 * 86400000);
      const newGrant = {
        id: generateId('gr'),
        organizationName: orgName,
        requesterName,
        requesterEmail,
        grantedAt: now.toISOString(),
        expiresAt: expiry.toISOString(),
        scope: ['identity', 'offer_validity', 'compensation'] as (
          | 'identity'
          | 'offer_validity'
          | 'compensation'
          | 'dates'
        )[],
        status: 'active' as const,
      };
      setState((prev) => {
        const existing = prev.consents[candidateId];
        if (!existing) return prev;
        return {
          ...prev,
          consents: {
            ...prev.consents,
            [candidateId]: {
              ...existing,
              grants: [newGrant, ...existing.grants],
            },
          },
          auditLogs: appendAudit(prev, {
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: 'GRANTED_ORGANIZATION_ACCESS',
            resourceType: 'Consent',
            resourceId: newGrant.id,
            details: `Granted 30-day passport access to ${orgName}.`,
          }),
        };
      });
      pushToast({
        title: `Access granted to ${orgName}`,
        tone: 'success',
      });
    },
    [currentUser, pushToast]
  );

  const recordPassportCheck = useCallback(
    async (offerId: string, verifierOrg: string, verifierName: string) => {
      setState((prev) => {
        const offer = prev.offers.find((o) => o.id === offerId);
        if (!offer) return prev;
        const consent = prev.consents[offer.candidateId];
        const scopeAccessed = ['Employer & Role'];
        if (consent?.showBaseSalary) scopeAccessed.push('Base Salary');
        if (consent?.showBonusAndEquity) scopeAccessed.push('Equity & Bonus');
        if (consent?.showStartDates) scopeAccessed.push('Start Date');

        const outcome =
          offer.verificationStatus === 'discrepancy_flagged_demo'
            ? ('Discrepancy Noted (Demo)' as const)
            : offer.verificationStatus === 'pending_employer_demo'
              ? ('Pending Confirmation' as const)
              : ('Simulated Match (Demo)' as const);

        return {
          ...prev,
          verificationLogs: [
            {
              id: generateId('VL'),
              offerId: offer.id,
              passportToken: offer.passportToken,
              candidateId: offer.candidateId,
              candidateName: offer.candidateName,
              verifierOrg,
              verifierName,
              checkedAt: new Date().toISOString(),
              scopeAccessed,
              outcome,
            },
            ...prev.verificationLogs,
          ],
          auditLogs: appendAudit(prev, {
            actorName: verifierName,
            actorRole: currentUser.role,
            organization: verifierOrg,
            action: 'PASSPORT_LOOKUP',
            resourceType: 'Offer',
            resourceId: offer.id,
            details: `Checked passport ${offer.passportToken} (${outcome}).`,
          }),
        };
      });
      pushToast({
        title: 'Simulated passport check logged',
        tone: 'info',
      });
    },
    [currentUser.role, pushToast]
  );

  const createVerificationRequest = useCallback(
    async (input: { offerId: string; priority: 'Standard' | 'Urgent'; notes: string }) => {
      const offer = state.offers.find((o) => o.id === input.offerId);
      if (!offer) throw new Error('Offer not found');
      const newReq: VerificationRequest = {
        id: generateId('VR'),
        offerId: offer.id,
        passportToken: offer.passportToken,
        candidateId: offer.candidateId,
        candidateName: offer.candidateName,
        companyName: offer.companyName,
        roleTitle: offer.roleTitle,
        requestedByOrg: currentUser.organizationName ?? 'HR Reviewer',
        requestedByHr: currentUser.name,
        requestedAt: new Date().toISOString(),
        priority: input.priority,
        status: 'pending',
        notes: input.notes,
      };
      setState((prev) => ({
        ...prev,
        verificationRequests: [newReq, ...prev.verificationRequests],
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          organization: currentUser.organizationName,
          action: 'CREATED_VERIFICATION_REQUEST',
          resourceType: 'Offer',
          resourceId: offer.id,
          details: input.notes,
        }),
      }));
      pushToast({
        title: 'Verification request created',
        description: `${newReq.id} added to Verification Requests.`,
        tone: 'success',
      });
      return newReq;
    },
    [currentUser, state.offers, pushToast]
  );

  const updateVerificationRequestStatus = useCallback(
    async (requestId: string, status: VerificationRequest['status'], note?: string) => {
      setState((prev) => ({
        ...prev,
        verificationRequests: prev.verificationRequests.map((r) =>
          r.id === requestId ? { ...r, status, notes: note ?? r.notes } : r
        ),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          organization: currentUser.organizationName,
          action: `VERIFICATION_REQUEST_${status.toUpperCase()}`,
          resourceType: 'Offer',
          resourceId: requestId,
          details: note ?? `Updated request ${requestId} to ${status}.`,
        }),
      }));
      pushToast({
        title: `Request ${requestId} updated`,
        tone: status === 'flagged' ? 'warning' : 'success',
      });
    },
    [currentUser, pushToast]
  );

  const createFraudAlert = useCallback(
    async (input: {
      offerId: string;
      severity: FraudAlert['severity'];
      reason: string;
      claimedSummary: string;
      referenceSummary: string;
    }) => {
      const offer = state.offers.find((o) => o.id === input.offerId);
      const alert: FraudAlert = {
        id: generateId('FA'),
        offerId: input.offerId,
        candidateName: offer?.candidateName ?? 'Unknown Candidate',
        companyName: offer?.companyName ?? 'Unknown Company',
        severity: input.severity,
        reason: input.reason,
        claimedSummary: input.claimedSummary,
        referenceSummary: input.referenceSummary,
        detectedAt: new Date().toISOString(),
        reportedBy: `${currentUser.name} (${currentUser.organizationName ?? currentUser.role})`,
        status: 'open',
      };
      setState((prev) => ({
        ...prev,
        fraudAlerts: [alert, ...prev.fraudAlerts],
        offers: prev.offers.map((o) =>
          o.id === input.offerId
            ? { ...o, verificationStatus: 'discrepancy_flagged_demo', lifecycleStatus: 'under_review' }
            : o
        ),
        notifications: appendNotification(prev, {
          targetRole: 'admin',
          title: `New ${input.severity} Fraud Alert (${alert.id})`,
          message: `${input.reason} on ${input.offerId}.`,
          category: 'security',
          linkTo: '/admin/fraud-reports',
        }),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          organization: currentUser.organizationName,
          action: 'CREATED_FRAUD_ALERT',
          resourceType: 'FraudAlert',
          resourceId: alert.id,
          details: input.reason,
        }),
      }));
      pushToast({
        title: `Fraud alert ${alert.id} raised`,
        description: 'Offer flagged for discrepancy review.',
        tone: 'warning',
      });
      return alert;
    },
    [currentUser, state.offers, pushToast]
  );

  const escalateFraudAlert = useCallback(
    async (alertId: string): Promise<InvestigationCase> => {
      const alert = state.fraudAlerts.find((a) => a.id === alertId);
      if (!alert) throw new Error('Alert not found');
      const newCase: InvestigationCase = {
        id: generateId('CASE'),
        fraudAlertId: alert.id,
        offerId: alert.offerId,
        subjectName: `${alert.candidateName} — ${alert.companyName} (${alert.offerId})`,
        subjectType: 'Offer Document',
        severity: alert.severity === 'Low' ? 'Medium' : alert.severity,
        assignedTo: 'Soren Lindqvist',
        openedAt: new Date().toISOString(),
        status: 'open',
        summary: `${alert.reason}. Claimed: ${alert.claimedSummary}. Reference: ${alert.referenceSummary}.`,
        notes: [
          {
            id: generateId('note'),
            author: currentUser.name,
            timestamp: new Date().toISOString(),
            content: `Escalated from Fraud Alert ${alert.id}.`,
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        fraudAlerts: prev.fraudAlerts.map((a) =>
          a.id === alertId ? { ...a, status: 'escalated' } : a
        ),
        investigationCases: [newCase, ...prev.investigationCases],
        notifications: appendNotification(prev, {
          targetRole: 'admin',
          title: `Escalated Investigation ${newCase.id}`,
          message: `Fraud alert ${alert.id} promoted to active investigation.`,
          category: 'security',
          linkTo: '/admin/investigations',
        }),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          organization: currentUser.organizationName,
          action: 'ESCALATED_TO_INVESTIGATION',
          resourceType: 'Case',
          resourceId: newCase.id,
          details: `Promoted fraud alert ${alertId} to case ${newCase.id}.`,
        }),
      }));
      pushToast({
        title: `Escalated to ${newCase.id}`,
        description: 'Investigation case is now visible in Admin TrustOps.',
        tone: 'warning',
      });
      return newCase;
    },
    [currentUser, state.fraudAlerts, pushToast]
  );

  const dismissFraudAlert = useCallback(
    async (alertId: string) => {
      setState((prev) => ({
        ...prev,
        fraudAlerts: prev.fraudAlerts.map((a) =>
          a.id === alertId ? { ...a, status: 'dismissed' } : a
        ),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          organization: currentUser.organizationName,
          action: 'DISMISSED_FRAUD_ALERT',
          resourceType: 'FraudAlert',
          resourceId: alertId,
          details: 'Marked alert as false positive / dismissed in demo sandbox.',
        }),
      }));
      pushToast({ title: `Alert ${alertId} dismissed`, tone: 'info' });
    },
    [currentUser, pushToast]
  );

  const updateOrganizationStatus = useCallback(
    async (orgId: string, status: Organization['kybStatus'], note?: string) => {
      setState((prev) => ({
        ...prev,
        organizations: prev.organizations.map((o) =>
          o.id === orgId
            ? {
                ...o,
                kybStatus: status,
                domainDnsCheck: status === 'verified_demo' ? true : o.domainDnsCheck,
                registryCheck: status === 'verified_demo' ? true : o.registryCheck,
                signatoryVerified: status === 'verified_demo' ? true : o.signatoryVerified,
              }
            : o
        ),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          action: `ORG_KYB_${status.toUpperCase()}`,
          resourceType: 'Organization',
          resourceId: orgId,
          details: note ?? `Updated organization KYB status to ${status}.`,
        }),
      }));
      pushToast({
        title: 'Organization status updated',
        description: `KYB status set to ${status}.`,
        tone: status === 'suspended' ? 'warning' : 'success',
      });
    },
    [currentUser, pushToast]
  );

  const toggleUserStatus = useCallback(
    async (userId: string) => {
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        if (!target) return prev;
        const nextStatus = target.status === 'active' ? 'suspended' : 'active';
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)),
          auditLogs: appendAudit(prev, {
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: `USER_${nextStatus.toUpperCase()}`,
            resourceType: 'User',
            resourceId: userId,
            details: `Changed account status for ${target.name} to ${nextStatus}.`,
          }),
        };
      });
      pushToast({ title: 'User account status updated', tone: 'info' });
    },
    [currentUser, pushToast]
  );

  const updateInvestigationCase = useCallback(
    async (caseId: string, status: InvestigationCase['status'], note?: string) => {
      setState((prev) => ({
        ...prev,
        investigationCases: prev.investigationCases.map((c) =>
          c.id === caseId
            ? {
                ...c,
                status,
                notes: note
                  ? [
                      ...c.notes,
                      {
                        id: generateId('note'),
                        author: currentUser.name,
                        timestamp: new Date().toISOString(),
                        content: note,
                      },
                    ]
                  : c.notes,
              }
            : c
        ),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          action: `CASE_${status.toUpperCase()}`,
          resourceType: 'Case',
          resourceId: caseId,
          details: note ?? `Updated case ${caseId} to ${status}.`,
        }),
      }));
      pushToast({
        title: `Case ${caseId} updated`,
        description: `Status: ${status}`,
        tone: 'success',
      });
    },
    [currentUser, pushToast]
  );

  const addBlacklistEntry = useCallback(
    async (input: {
      entityValue: string;
      entityType: BlacklistEntry['entityType'];
      reason: string;
      severity: BlacklistEntry['severity'];
    }) => {
      const entry: BlacklistEntry = {
        id: generateId('BL'),
        entityValue: input.entityValue,
        entityType: input.entityType,
        reason: input.reason,
        severity: input.severity,
        addedBy: currentUser.name,
        addedAt: new Date().toISOString(),
        status: 'active',
      };
      setState((prev) => ({
        ...prev,
        blacklist: [entry, ...prev.blacklist],
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          action: 'ADDED_BLACKLIST_ENTRY',
          resourceType: 'Blacklist',
          resourceId: entry.id,
          details: `Blacklisted ${input.entityType}: ${input.entityValue} (${input.reason}).`,
        }),
      }));
      pushToast({
        title: 'Blacklist entry added',
        description: `${input.entityValue} added to registry.`,
        tone: 'warning',
      });
      return entry;
    },
    [currentUser, pushToast]
  );

  const toggleBlacklistStatus = useCallback(
    async (entryId: string) => {
      setState((prev) => {
        const target = prev.blacklist.find((b) => b.id === entryId);
        if (!target) return prev;
        const nextStatus = target.status === 'active' ? 'lifted' : 'active';
        return {
          ...prev,
          blacklist: prev.blacklist.map((b) =>
            b.id === entryId ? { ...b, status: nextStatus } : b
          ),
          auditLogs: appendAudit(prev, {
            actorName: currentUser.name,
            actorRole: currentUser.role,
            action: `BLACKLIST_${nextStatus.toUpperCase()}`,
            resourceType: 'Blacklist',
            resourceId: entryId,
            details: `${target.entityValue} marked as ${nextStatus}.`,
          }),
        };
      });
      pushToast({ title: 'Blacklist entry updated', tone: 'info' });
    },
    [currentUser, pushToast]
  );

  const resolveAppeal = useCallback(
    async (appealId: string, decision: 'upheld' | 'overturned', decisionNote: string) => {
      setState((prev) => ({
        ...prev,
        appeals: prev.appeals.map((a) =>
          a.id === appealId ? { ...a, status: decision, decisionNote } : a
        ),
        auditLogs: appendAudit(prev, {
          actorName: currentUser.name,
          actorRole: currentUser.role,
          action: `APPEAL_${decision.toUpperCase()}`,
          resourceType: 'Appeal',
          resourceId: appealId,
          details: decisionNote,
        }),
      }));
      pushToast({
        title: `Appeal ${appealId} ${decision}`,
        tone: decision === 'overturned' ? 'success' : 'info',
      });
    },
    [currentUser, pushToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback((role: UserRole) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.targetRole === role ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const value = useMemo<OfferTrustContextValue>(
    () => ({
      isDemoMode: true,
      isLoading: false,
      authInitialized: true,
      authenticatedUser: currentUser,
      state,
      currentUser,
      toasts,
      dismissToast,
      pushToast,
      resetDemoData,
      switchRole,
      loginAsEmail,
      registerAccount,
      updateProfile,
      createOffer,
      updateOfferLifecycle,
      updateOfferVerification,
      updateConsentSettings,
      revokeAccessGrant,
      grantOrganizationAccess,
      recordPassportCheck,
      createVerificationRequest,
      updateVerificationRequestStatus,
      createFraudAlert,
      escalateFraudAlert,
      dismissFraudAlert,
      updateOrganizationStatus,
      toggleUserStatus,
      updateInvestigationCase,
      addBlacklistEntry,
      toggleBlacklistStatus,
      resolveAppeal,
      markNotificationRead,
      markAllNotificationsRead,
    }),
    [
      state,
      currentUser,
      toasts,
      dismissToast,
      pushToast,
      resetDemoData,
      switchRole,
      loginAsEmail,
      registerAccount,
      updateProfile,
      createOffer,
      updateOfferLifecycle,
      updateOfferVerification,
      updateConsentSettings,
      revokeAccessGrant,
      grantOrganizationAccess,
      recordPassportCheck,
      createVerificationRequest,
      updateVerificationRequestStatus,
      createFraudAlert,
      escalateFraudAlert,
      dismissFraudAlert,
      updateOrganizationStatus,
      toggleUserStatus,
      updateInvestigationCase,
      addBlacklistEntry,
      toggleBlacklistStatus,
      resolveAppeal,
      markNotificationRead,
      markAllNotificationsRead,
    ]
  );

  return <OfferTrustContext.Provider value={value}>{children}</OfferTrustContext.Provider>;
};
