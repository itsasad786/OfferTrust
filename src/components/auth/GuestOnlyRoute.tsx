import React from 'react';
import { Navigate } from 'react-router-dom';
import { useOfferTrust } from '../../store/offerTrustContext';
import { UserRole } from '../../types/domain';
import { SkeletonBlock } from '../ui/Skeleton';

const ROLE_HOME: Record<UserRole, string> = {
  candidate: '/candidate/overview',
  hr: '/hr/overview',
  company: '/company/overview',
  admin: '/admin/overview',
};

export const GuestOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isDemoMode, authInitialized, authenticatedUser } = useOfferTrust();

  if (isDemoMode) {
    return <>{children}</>;
  }

  if (!authInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 space-y-4">
          <SkeletonBlock className="h-6 w-40" />
          <SkeletonBlock className="h-4 w-64" />
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
        </div>
      </div>
    );
  }

  if (authenticatedUser) {
    return <Navigate to={ROLE_HOME[authenticatedUser.role]} replace />;
  }

  return <>{children}</>;
};
