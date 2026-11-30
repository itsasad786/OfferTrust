import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOfferTrust } from '../store/offerTrustContext';

export function useWorkspaceNavigate() {
  const navigate = useNavigate();
  const { isDemoMode } = useOfferTrust();

  return useCallback(
    (to: string | number) => {
      if (typeof to === 'number') {
        navigate(to);
        return;
      }
      if (isDemoMode && to.startsWith('/') && !to.startsWith('/demo') && !to.startsWith('/auth') && to !== '/') {
        navigate(`/demo${to}`);
      } else {
        navigate(to);
      }
    },
    [navigate, isDemoMode]
  );
}
