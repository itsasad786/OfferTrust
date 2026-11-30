import React from 'react';
import { Navigate } from 'react-router-dom';
import { SkeletonDashboard } from '../ui/Skeleton';
import { useOfferTrust } from '../../store/offerTrustContext';
import { UserRole } from '../../types/domain';

const ROLE_HOME: Record<UserRole, string> = {
  candidate: '/candidate/overview',
  hr: '/hr/overview',
  company: '/company/overview',
  admin: '/admin/overview',
};

export const ProtectedRoute: React.FC<{
  allowedRole: UserRole;
  children: React.ReactNode;
}> = ({ allowedRole, children }) => {
  const { isDemoMode, authInitialized, authenticatedUser } = useOfferTrust();

  // Demo mode routes are intentionally unrestricted sandbox previews
  if (isDemoMode) {
    return <>{children}</>;
  }

  if (!authInitialized) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 sm:p-10">
        <SkeletonDashboard />
      </div>
    );
  }

  if (!authenticatedUser) {
    return <Navigate to="/auth/login" replace />;
  }

  if (authenticatedUser.role !== allowedRole) {
    return <Navigate to={ROLE_HOME[authenticatedUser.role]} replace />;
  }

  return <>{children}</>;
};
