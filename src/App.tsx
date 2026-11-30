import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { GuestOnlyRoute } from './components/auth/GuestOnlyRoute';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ToastContainer } from './components/ui/ToastContainer';
import { LiveOfferTrustProvider } from './store/liveOfferTrustStore';
import { OfferTrustProvider } from './store/offerTrustStore';

// Public & Auth
import { LandingPage } from './pages/public/LandingPage';
import { PublicPassportPage } from './pages/public/PublicPassportPage';
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';

// Candidate
import { CandidateOverview } from './pages/candidate/CandidateOverview';
import { CandidateOffers } from './pages/candidate/CandidateOffers';
import { CandidateUploadOffer } from './pages/candidate/CandidateUploadOffer';
import { CandidatePassport } from './pages/candidate/CandidatePassport';
import { CandidateSharing } from './pages/candidate/CandidateSharing';
import { CandidateHistory } from './pages/candidate/CandidateHistory';
import { CandidateNotifications } from './pages/candidate/CandidateNotifications';
import { CandidateProfile } from './pages/candidate/CandidateProfile';

// HR Professional
import { HrOverview } from './pages/hr/HrOverview';
import { HrCandidateSearch } from './pages/hr/HrCandidateSearch';
import { HrOfferVerification } from './pages/hr/HrOfferVerification';
import { HrVerificationRequests } from './pages/hr/HrVerificationRequests';
import { HrCompensationInsights } from './pages/hr/HrCompensationInsights';
import { HrFraudAlerts } from './pages/hr/HrFraudAlerts';
import { HrActivityHistory } from './pages/hr/HrActivityHistory';

// Company
import { CompanyOverview } from './pages/company/CompanyOverview';
import { CompanyIssueOffer } from './pages/company/CompanyIssueOffer';
import { CompanyIssuedOffers } from './pages/company/CompanyIssuedOffers';
import { CompanyVerifySubmitted } from './pages/company/CompanyVerifySubmitted';
import { CompanyCandidates } from './pages/company/CompanyCandidates';
import { CompanyOrgVerification } from './pages/company/CompanyOrgVerification';
import { CompanyAnalytics } from './pages/company/CompanyAnalytics';
import { CompanyAuditLogs } from './pages/company/CompanyAuditLogs';

// Administrator
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminOrganizations } from './pages/admin/AdminOrganizations';
import { AdminUsers } from './pages/admin/AdminUsers';
import { AdminOfferVerification } from './pages/admin/AdminOfferVerification';
import { AdminFraudReports } from './pages/admin/AdminFraudReports';
import { AdminInvestigations } from './pages/admin/AdminInvestigations';
import { AdminBlacklist } from './pages/admin/AdminBlacklist';
import { AdminAppeals } from './pages/admin/AdminAppeals';
import { AdminAuditLogs } from './pages/admin/AdminAuditLogs';

const RoleRoutes: React.FC<{ protect: boolean }> = ({ protect }) => {
  const wrap = (role: 'candidate' | 'hr' | 'company' | 'admin', el: React.ReactNode) =>
    protect ? <ProtectedRoute allowedRole={role}>{el}</ProtectedRoute> : el;

  return (
    <Routes>
      <Route path="verify/:passportId" element={<PublicPassportPage />} />

      {/* Candidate */}
      <Route path="candidate" element={<Navigate to="candidate/overview" replace />} />
      <Route path="candidate/overview" element={wrap('candidate', <CandidateOverview />)} />
      <Route path="candidate/offers" element={wrap('candidate', <CandidateOffers />)} />
      <Route path="candidate/upload" element={wrap('candidate', <CandidateUploadOffer />)} />
      <Route path="candidate/passport" element={wrap('candidate', <CandidatePassport />)} />
      <Route path="candidate/sharing" element={wrap('candidate', <CandidateSharing />)} />
      <Route path="candidate/history" element={wrap('candidate', <CandidateHistory />)} />
      <Route path="candidate/notifications" element={wrap('candidate', <CandidateNotifications />)} />
      <Route path="candidate/profile" element={wrap('candidate', <CandidateProfile />)} />

      {/* HR Professional */}
      <Route path="hr" element={<Navigate to="hr/overview" replace />} />
      <Route path="hr/overview" element={wrap('hr', <HrOverview />)} />
      <Route path="hr/search" element={wrap('hr', <HrCandidateSearch />)} />
      <Route path="hr/verify" element={wrap('hr', <HrOfferVerification />)} />
      <Route path="hr/requests" element={wrap('hr', <HrVerificationRequests />)} />
      <Route path="hr/compensation" element={wrap('hr', <HrCompensationInsights />)} />
      <Route path="hr/fraud-alerts" element={wrap('hr', <HrFraudAlerts />)} />
      <Route path="hr/activity" element={wrap('hr', <HrActivityHistory />)} />

      {/* Company */}
      <Route path="company" element={<Navigate to="company/overview" replace />} />
      <Route path="company/overview" element={wrap('company', <CompanyOverview />)} />
      <Route path="company/issue" element={wrap('company', <CompanyIssueOffer />)} />
      <Route path="company/offers" element={wrap('company', <CompanyIssuedOffers />)} />
      <Route path="company/verify-submitted" element={wrap('company', <CompanyVerifySubmitted />)} />
      <Route path="company/candidates" element={wrap('company', <CompanyCandidates />)} />
      <Route path="company/org-verification" element={wrap('company', <CompanyOrgVerification />)} />
      <Route path="company/analytics" element={wrap('company', <CompanyAnalytics />)} />
      <Route path="company/audit-logs" element={wrap('company', <CompanyAuditLogs />)} />

      {/* Administrator */}
      <Route path="admin" element={<Navigate to="admin/overview" replace />} />
      <Route path="admin/overview" element={wrap('admin', <AdminOverview />)} />
      <Route path="admin/organizations" element={wrap('admin', <AdminOrganizations />)} />
      <Route path="admin/users" element={wrap('admin', <AdminUsers />)} />
      <Route path="admin/offer-verification" element={wrap('admin', <AdminOfferVerification />)} />
      <Route path="admin/fraud-reports" element={wrap('admin', <AdminFraudReports />)} />
      <Route path="admin/investigations" element={wrap('admin', <AdminInvestigations />)} />
      <Route path="admin/blacklist" element={wrap('admin', <AdminBlacklist />)} />
      <Route path="admin/appeals" element={wrap('admin', <AdminAppeals />)} />
      <Route path="admin/audit-logs" element={wrap('admin', <AdminAuditLogs />)} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          {/* Isolated Demo Workspace — untouched sandbox experience */}
          <Route
            path="/demo/*"
            element={
              <OfferTrustProvider>
                <RoleRoutes protect={false} />
                <ToastContainer />
              </OfferTrustProvider>
            }
          />

          {/* Live Production Application — backed by real database & authentication */}
          <Route
            path="/*"
            element={
              <LiveOfferTrustProvider>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route
                    path="/auth/login"
                    element={
                      <GuestOnlyRoute>
                        <LoginPage />
                      </GuestOnlyRoute>
                    }
                  />
                  <Route
                    path="/auth/signup"
                    element={
                      <GuestOnlyRoute>
                        <SignupPage />
                      </GuestOnlyRoute>
                    }
                  />
                  <Route
                    path="/auth/forgot-password"
                    element={
                      <GuestOnlyRoute>
                        <ForgotPasswordPage />
                      </GuestOnlyRoute>
                    }
                  />
                  <Route path="/*" element={<RoleRoutes protect={true} />} />
                </Routes>
                <ToastContainer />
              </LiveOfferTrustProvider>
            }
          />
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  );
};

export default App;
