import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, uploadWithProgress } from '../services/apiClient';
import {
  AppealRecord,
  AuditLogEntry,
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
  VerificationLog,
  VerificationRequest,
  VerificationStatus,
} from '../types/domain';
import {
  NewOfferInput,
  OfferTrustContext,
  OfferTrustContextValue,
  PdfExtractPreview,
  ToastMessage,
} from './offerTrustContext';

const EMPTY_GUEST_USER: UserAccount = {
  id: 'guest',
  name: 'Guest',
  email: '',
  role: 'candidate',
  title: 'Visitor',
  location: '',
  status: 'active',
  avatarInitials: 'OT',
  joinedAt: new Date().toISOString(),
};

function createEmptyLiveState(): DemoStoreState {
  return {
    currentUserId: '',
    users: [],
    organizations: [],
    offers: [],
    consents: {},
    verificationRequests: [],
    verificationLogs: [],
    fraudAlerts: [],
    investigationCases: [],
    blacklist: [],
    appeals: [],
    notifications: [],
    auditLogs: [],
  };
}

export const LiveOfferTrustProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authInitialized, setAuthInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authUser, setAuthUser] = useState<UserAccount | null>(null);
  const [state, setState] = useState<DemoStoreState>(createEmptyLiveState);
  const [liveAnalytics, setLiveAnalytics] = useState<OfferTrustContextValue['liveAnalytics']>(
    undefined
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `TST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const loadWorkspaceForUser = useCallback(
    async (user: UserAccount) => {
      setIsLoading(true);
      try {
        const orgsResp = await apiRequest<{ organizations: Organization[] }>(
          '/api/auth/organizations'
        );

        if (user.role === 'candidate') {
          const data = await apiRequest<{
            offers: OfferRecord[];
            consent: ConsentSettings | null;
            verificationLogs: VerificationLog[];
            notifications: NotificationItem[];
          }>('/api/candidate/overview');
          setState({
            ...createEmptyLiveState(),
            currentUserId: user.id,
            users: [user],
            organizations: orgsResp.organizations,
            offers: data.offers,
            consents: data.consent ? { [user.id]: data.consent } : {},
            verificationLogs: data.verificationLogs,
            notifications: data.notifications,
          });
        } else if (user.role === 'hr') {
          const data = await apiRequest<{
            offers: OfferRecord[];
            verificationRequests: VerificationRequest[];
            fraudAlerts: FraudAlert[];
            auditLogs: AuditLogEntry[];
            notifications: NotificationItem[];
          }>('/api/hr/overview');
          setState({
            ...createEmptyLiveState(),
            currentUserId: user.id,
            users: [user],
            organizations: orgsResp.organizations,
            offers: data.offers,
            verificationRequests: data.verificationRequests,
            fraudAlerts: data.fraudAlerts,
            auditLogs: data.auditLogs,
            notifications: data.notifications,
          });
        } else if (user.role === 'company') {
          const data = await apiRequest<{
            organization: Organization;
            offers: OfferRecord[];
            analytics: NonNullable<OfferTrustContextValue['liveAnalytics']>['companyAnalytics'];
            auditLogs: AuditLogEntry[];
            notifications: NotificationItem[];
          }>('/api/company/overview');
          setLiveAnalytics({ companyAnalytics: data.analytics });
          setState({
            ...createEmptyLiveState(),
            currentUserId: user.id,
            users: [user],
            organizations: [
              data.organization,
              ...orgsResp.organizations.filter((o) => o.id !== data.organization.id),
            ],
            offers: data.offers,
            auditLogs: data.auditLogs,
            notifications: data.notifications,
          });
        } else if (user.role === 'admin') {
          const data = await apiRequest<{
            organizations: Organization[];
            users: UserAccount[];
            offers: OfferRecord[];
            fraudAlerts: FraudAlert[];
            investigationCases: InvestigationCase[];
            blacklist: BlacklistEntry[];
            appeals: AppealRecord[];
            auditLogs: AuditLogEntry[];
            notifications: NotificationItem[];
            throughputTrend: { label: string; value: number }[];
          }>('/api/admin/overview');
          setLiveAnalytics({ adminThroughputTrend: data.throughputTrend });
          setState({
            ...createEmptyLiveState(),
            currentUserId: user.id,
            users: data.users,
            organizations: data.organizations,
            offers: data.offers,
            fraudAlerts: data.fraudAlerts,
            investigationCases: data.investigationCases,
            blacklist: data.blacklist,
            appeals: data.appeals,
            auditLogs: data.auditLogs,
            notifications: data.notifications,
          });
        }
      } catch (err) {
        pushToast({
          title: 'Failed to load workspace data',
          description: err instanceof Error ? err.message : 'Please try again',
          tone: 'error',
        });
      } finally {
        setIsLoading(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ user: UserAccount }>('/api/auth/me');
        if (!active) return;
        setAuthUser(res.user);
        await loadWorkspaceForUser(res.user);
      } catch {
        if (!active) return;
        setAuthUser(null);
      } finally {
        if (active) setAuthInitialized(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspaceForUser]);

  const reloadCurrent = useCallback(async () => {
    if (authUser) {
      await loadWorkspaceForUser(authUser);
    }
  }, [authUser, loadWorkspaceForUser]);

  const loginWithCredentials = useCallback(
    async (email: string, password: string): Promise<UserAccount> => {
      const res = await apiRequest<{ user: UserAccount }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthUser(res.user);
      await loadWorkspaceForUser(res.user);
      pushToast({
        title: `Signed in as ${res.user.name}`,
        tone: 'success',
      });
      return res.user;
    },
    [loadWorkspaceForUser, pushToast]
  );

  const registerAccount = useCallback(
    async (input: {
      name: string;
      email: string;
      password?: string;
      role: UserRole;
      title: string;
      organizationName?: string;
      organizationDomain?: string;
      location: string;
    }): Promise<UserAccount> => {
      const res = await apiRequest<{ user: UserAccount }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setAuthUser(res.user);
      await loadWorkspaceForUser(res.user);
      pushToast({
        title: 'Account created',
        description: `Welcome to OfferTrust, ${res.user.name}`,
        tone: 'success',
      });
      return res.user;
    },
    [loadWorkspaceForUser, pushToast]
  );

  const logoutLive = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setAuthUser(null);
    setState(createEmptyLiveState());
    pushToast({ title: 'Signed out safely', tone: 'info' });
  }, [pushToast]);

  const updateProfile = useCallback(
    async (patch: Partial<UserAccount>) => {
      const res = await apiRequest<{ user: UserAccount }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setAuthUser(res.user);
      pushToast({ title: 'Profile updated', tone: 'success' });
    },
    [pushToast]
  );

  const extractOfferPdf = useCallback(async (file: File): Promise<PdfExtractPreview> => {
    const fd = new FormData();
    fd.append('file', file);
    return uploadWithProgress<PdfExtractPreview>('/api/candidate/offers/extract', fd);
  }, []);

  const uploadCandidateOfferPdf = useCallback(
    async (
      file: File,
      input: Omit<NewOfferInput, 'source' | 'candidateName' | 'candidateEmail'>,
      onProgress?: (pct: number) => void
    ): Promise<OfferRecord> => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('companyId', input.companyId);
      fd.append('roleTitle', input.roleTitle);
      fd.append('department', input.department);
      fd.append('level', input.level);
      fd.append('location', input.location);
      fd.append('workMode', input.workMode);
      fd.append('employmentType', input.employmentType);
      fd.append('baseSalary', String(input.baseSalary));
      fd.append('annualBonus', String(input.annualBonus));
      fd.append('equityTotal', String(input.equityTotal));
      fd.append('equityVestingYears', String(input.equityVestingYears));
      fd.append('signingBonus', String(input.signingBonus));
      fd.append('startDate', input.startDate);
      fd.append('expiresAt', input.expiresAt);
      fd.append('clauses', input.clauses.join('; '));

      const res = await uploadWithProgress<{ offer: OfferRecord }>(
        '/api/candidate/offers',
        fd,
        onProgress
      );
      await reloadCurrent();
      pushToast({
        title: 'Offer PDF uploaded & fingerprinted',
        description: `${res.offer.offerCode ?? res.offer.id} queued for employer confirmation.`,
        tone: 'success',
      });
      return res.offer;
    },
    [reloadCurrent, pushToast]
  );

  const downloadOfferPdf = useCallback(
    async (documentId: string, fileName = 'OfferTrust_Document.pdf') => {
      const res = await fetch(`/api/documents/${documentId}/download`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Download denied' }));
        pushToast({
          title: 'Document download failed',
          description: err.error || `HTTP ${res.status}`,
          tone: 'error',
        });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    [pushToast]
  );

  const createOffer = useCallback(
    async (input: NewOfferInput): Promise<OfferRecord> => {
      const res = await apiRequest<{ offer: OfferRecord }>('/api/company/offers', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await reloadCurrent();
      pushToast({
        title: 'Official offer issued',
        description: `${res.offer.offerCode ?? res.offer.id} generated with signed QR Passport.`,
        tone: 'success',
      });
      return res.offer;
    },
    [reloadCurrent, pushToast]
  );

  const updateOfferLifecycle = useCallback(
    async (offerId: string, status: OfferLifecycleStatus, note?: string) => {
      if (authUser?.role === 'company') {
        await apiRequest(`/api/company/offers/${offerId}/lifecycle`, {
          method: 'PATCH',
          body: JSON.stringify({ status, note }),
        });
      } else {
        await apiRequest(`/api/candidate/offers/${offerId}/lifecycle`, {
          method: 'PATCH',
          body: JSON.stringify({ status, note }),
        });
      }
      await reloadCurrent();
      pushToast({ title: `Offer updated to ${status}`, tone: 'success' });
    },
    [authUser?.role, reloadCurrent, pushToast]
  );

  const updateOfferVerification = useCallback(
    async (offerId: string, verificationStatus: VerificationStatus, note: string) => {
      await apiRequest(`/api/admin/offers/${offerId}/verification`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus, note }),
      });
      await reloadCurrent();
      pushToast({ title: `Verification status set to ${verificationStatus}`, tone: 'success' });
    },
    [reloadCurrent, pushToast]
  );

  const confirmSubmittedOffer = useCallback(
    async (offerId: string, decision: 'verify' | 'reject', note: string) => {
      await apiRequest(`/api/company/submitted-offers/${offerId}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ decision, note }),
      });
      await reloadCurrent();
      pushToast({
        title: decision === 'verify' ? 'Offer confirmed as Verified' : 'Discrepancy flagged',
        tone: decision === 'verify' ? 'success' : 'warning',
      });
    },
    [reloadCurrent, pushToast]
  );

  const updateConsentSettings = useCallback(
    async (_candidateId: string, patch: Partial<ConsentSettings>) => {
      await apiRequest('/api/candidate/consent', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await reloadCurrent();
      pushToast({ title: 'Consent settings saved', tone: 'success' });
    },
    [reloadCurrent, pushToast]
  );

  const revokeAccessGrant = useCallback(
    async (_candidateId: string, grantId: string) => {
      await apiRequest(`/api/candidate/consent/grants/${grantId}/revoke`, {
        method: 'POST',
      });
      await reloadCurrent();
      pushToast({ title: 'Organization access revoked', tone: 'warning' });
    },
    [reloadCurrent, pushToast]
  );

  const grantOrganizationAccess = useCallback(
    async (
      _candidateId: string,
      organizationName: string,
      requesterName: string,
      requesterEmail: string
    ) => {
      await apiRequest('/api/candidate/consent/grants', {
        method: 'POST',
        body: JSON.stringify({ organizationName, requesterName, requesterEmail }),
      });
      await reloadCurrent();
      pushToast({ title: `Access granted to ${organizationName}`, tone: 'success' });
    },
    [reloadCurrent, pushToast]
  );

  const recordPassportCheck = useCallback(
    async (offerId: string) => {
      if (authUser?.role === 'hr') {
        await apiRequest(`/api/hr/offers/${offerId}/check`, { method: 'POST' });
        await reloadCurrent();
      }
    },
    [authUser?.role, reloadCurrent]
  );

  const createVerificationRequest = useCallback(
    async (input: { offerId: string; priority: 'Standard' | 'Urgent'; notes: string }) => {
      const res = await apiRequest<{ requestId: string }>('/api/hr/requests', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await reloadCurrent();
      pushToast({ title: 'Verification request created', tone: 'success' });
      return {
        id: res.requestId,
        offerId: input.offerId,
        passportToken: '',
        candidateId: '',
        candidateName: '',
        companyName: '',
        roleTitle: '',
        requestedByOrg: '',
        requestedByHr: '',
        requestedAt: new Date().toISOString(),
        priority: input.priority,
        status: 'pending' as const,
        notes: input.notes,
      };
    },
    [reloadCurrent, pushToast]
  );

  const updateVerificationRequestStatus = useCallback(
    async (requestId: string, status: VerificationRequest['status'], note?: string) => {
      const apiStatus =
        status === 'matched_demo' ? 'verified' : status === 'flagged' ? 'rejected' : status;
      await apiRequest(`/api/hr/requests/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: apiStatus, notes: note }),
      });
      await reloadCurrent();
      pushToast({ title: 'Verification request updated', tone: 'success' });
    },
    [reloadCurrent, pushToast]
  );

  const createFraudAlert = useCallback(
    async (input: {
      offerId: string;
      severity: FraudAlert['severity'];
      reason: string;
      claimedSummary: string;
      referenceSummary: string;
    }) => {
      const res = await apiRequest<{ alert: FraudAlert }>('/api/hr/fraud-alerts', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await reloadCurrent();
      pushToast({ title: 'Fraud alert submitted', tone: 'warning' });
      return res.alert;
    },
    [reloadCurrent, pushToast]
  );

  const escalateFraudAlert = useCallback(
    async (alertId: string) => {
      const endpoint =
        authUser?.role === 'admin'
          ? `/api/admin/fraud-alerts/${alertId}/escalate`
          : `/api/hr/fraud-alerts/${alertId}/escalate`;
      const res = await apiRequest<{ investigationCase: InvestigationCase }>(endpoint, {
        method: 'POST',
      });
      await reloadCurrent();
      pushToast({ title: 'Escalated to Investigation Case', tone: 'warning' });
      return res.investigationCase;
    },
    [authUser?.role, reloadCurrent, pushToast]
  );

  const dismissFraudAlert = useCallback(
    async (alertId: string) => {
      const endpoint =
        authUser?.role === 'admin'
          ? `/api/admin/fraud-alerts/${alertId}/dismiss`
          : `/api/hr/fraud-alerts/${alertId}/dismiss`;
      await apiRequest(endpoint, { method: 'POST' });
      await reloadCurrent();
      pushToast({ title: 'Fraud alert dismissed', tone: 'info' });
    },
    [authUser?.role, reloadCurrent, pushToast]
  );

  const updateOrganizationStatus = useCallback(
    async (orgId: string, status: Organization['kybStatus'], note?: string) => {
      const mapped = status === 'verified_demo' ? 'verified' : status;
      await apiRequest(`/api/admin/organizations/${orgId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: mapped, note }),
      });
      await reloadCurrent();
      pushToast({ title: 'Organization KYB status updated', tone: 'success' });
    },
    [reloadCurrent, pushToast]
  );

  const submitCompanyKyb = useCallback(async () => {
    await apiRequest('/api/company/organization/verify-kyb', { method: 'POST' });
    await reloadCurrent();
    pushToast({ title: 'KYB checklist submitted for TrustOps review', tone: 'success' });
  }, [reloadCurrent, pushToast]);

  const toggleUserStatus = useCallback(
    async (userId: string) => {
      await apiRequest(`/api/admin/users/${userId}/toggle-status`, { method: 'POST' });
      await reloadCurrent();
      pushToast({ title: 'User status updated', tone: 'info' });
    },
    [reloadCurrent, pushToast]
  );

  const updateInvestigationCase = useCallback(
    async (caseId: string, status: InvestigationCase['status'], note?: string) => {
      await apiRequest(`/api/admin/investigations/${caseId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, note }),
      });
      await reloadCurrent();
      pushToast({ title: 'Investigation case updated', tone: 'success' });
    },
    [reloadCurrent, pushToast]
  );

  const addBlacklistEntry = useCallback(
    async (input: {
      entityValue: string;
      entityType: BlacklistEntry['entityType'];
      reason: string;
      severity: BlacklistEntry['severity'];
    }) => {
      const res = await apiRequest<{ entry: BlacklistEntry }>('/api/admin/blacklist', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await reloadCurrent();
      pushToast({ title: 'Blacklist entry added', tone: 'warning' });
      return res.entry;
    },
    [reloadCurrent, pushToast]
  );

  const toggleBlacklistStatus = useCallback(
    async (entryId: string) => {
      await apiRequest(`/api/admin/blacklist/${entryId}/toggle`, { method: 'POST' });
      await reloadCurrent();
      pushToast({ title: 'Blacklist entry updated', tone: 'info' });
    },
    [reloadCurrent, pushToast]
  );

  const resolveAppeal = useCallback(
    async (appealId: string, decision: 'upheld' | 'overturned', decisionNote: string) => {
      await apiRequest(`/api/admin/appeals/${appealId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ decision, decisionNote }),
      });
      await reloadCurrent();
      pushToast({ title: `Appeal ${decision}`, tone: 'success' });
    },
    [reloadCurrent, pushToast]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!authUser) return;
      await apiRequest(`/api/${authUser.role}/notifications/${id}/read`, { method: 'POST' });
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },
    [authUser]
  );

  const markAllNotificationsRead = useCallback(
    async (role: UserRole) => {
      await apiRequest(`/api/${role}/notifications/read-all`, { method: 'POST' });
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, read: true })),
      }));
    },
    []
  );

  const currentUser = authUser ?? EMPTY_GUEST_USER;

  const value = useMemo<OfferTrustContextValue>(
    () => ({
      isDemoMode: false,
      isLoading,
      authInitialized,
      authenticatedUser: authUser,
      state,
      currentUser,
      toasts,
      dismissToast,
      pushToast,
      resetDemoData: () => {},
      switchRole: () => currentUser,
      loginAsEmail: () => null,
      loginWithCredentials,
      logoutLive,
      registerAccount,
      updateProfile,
      createOffer,
      extractOfferPdf,
      uploadCandidateOfferPdf,
      downloadOfferPdf,
      updateOfferLifecycle,
      updateOfferVerification,
      confirmSubmittedOffer,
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
      submitCompanyKyb,
      toggleUserStatus,
      updateInvestigationCase,
      addBlacklistEntry,
      toggleBlacklistStatus,
      resolveAppeal,
      liveAnalytics,
      markNotificationRead,
      markAllNotificationsRead,
    }),
    [
      isLoading,
      authInitialized,
      authUser,
      state,
      currentUser,
      toasts,
      dismissToast,
      pushToast,
      loginWithCredentials,
      logoutLive,
      registerAccount,
      updateProfile,
      createOffer,
      extractOfferPdf,
      uploadCandidateOfferPdf,
      downloadOfferPdf,
      updateOfferLifecycle,
      updateOfferVerification,
      confirmSubmittedOffer,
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
      submitCompanyKyb,
      toggleUserStatus,
      updateInvestigationCase,
      addBlacklistEntry,
      toggleBlacklistStatus,
      resolveAppeal,
      liveAnalytics,
      markNotificationRead,
      markAllNotificationsRead,
    ]
  );

  return <OfferTrustContext.Provider value={value}>{children}</OfferTrustContext.Provider>;
};
