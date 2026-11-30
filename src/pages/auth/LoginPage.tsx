import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, FlaskConical, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { Button } from '../../components/ui/Button';
import { useOfferTrust } from '../../store/offerTrustContext';
import { UserRole } from '../../types/domain';

const ROLE_ROUTE: Record<UserRole, string> = {
  candidate: '/candidate/overview',
  hr: '/hr/overview',
  company: '/company/overview',
  admin: '/admin/overview',
};

export const LoginPage: React.FC = () => {
  const { loginWithCredentials } = useOfferTrust();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please enter your email and password.');
      return;
    }
    if (!loginWithCredentials) {
      navigate('/demo/candidate/overview');
      return;
    }
    setSubmitting(true);
    try {
      const user = await loginWithCredentials(email.trim(), password);
      navigate(ROLE_ROUTE[user.role], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-md"
      >
        <div className="mb-6 flex justify-center">
          <Link to="/">
            <BrandLogo showTagline />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-semibold text-slate-900">Sign in to OfferTrust</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              <ShieldCheck className="h-3 w-3" />
              Secure Login
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Access your verified OfferTrust workspace.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700" htmlFor="login-email">
                Work or Personal Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="min-h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700" htmlFor="login-password">
                  Password
                </label>
                <Link
                  to="/auth/forgot-password"
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                />
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              leftIcon={<FlaskConical className="h-4 w-4 text-blue-600" />}
              onClick={() => navigate('/demo/candidate/overview')}
            >
              Launch Demo Workspace
            </Button>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            New to OfferTrust?{' '}
            <Link to="/auth/signup" className="font-semibold text-blue-600 hover:text-blue-700">
              Create an account
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};
