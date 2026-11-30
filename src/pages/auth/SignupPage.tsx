import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Building2, QrCode, UserCheck } from 'lucide-react';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { Button } from '../../components/ui/Button';
import { useOfferTrust } from '../../store/offerTrustContext';
import { UserRole } from '../../types/domain';

const ROLE_OPTIONS: { role: 'candidate' | 'hr' | 'company'; label: string; desc: string; icon: React.ReactNode }[] = [
  { role: 'candidate', label: 'Candidate', desc: 'Manage & share offers', icon: <QrCode className="h-4 w-4" /> },
  { role: 'hr', label: 'HR Professional', desc: 'Verify & benchmark', icon: <UserCheck className="h-4 w-4" /> },
  { role: 'company', label: 'Company', desc: 'Issue & attest offers', icon: <Building2 className="h-4 w-4" /> },
];

const ROLE_ROUTE: Record<UserRole, string> = {
  candidate: '/candidate/overview',
  hr: '/hr/overview',
  company: '/company/overview',
  admin: '/admin/overview',
};

export const SignupPage: React.FC = () => {
  const { registerAccount } = useOfferTrust();
  const navigate = useNavigate();
  const [role, setRole] = useState<'candidate' | 'hr' | 'company'>('candidate');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [title, setTitle] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationDomain, setOrganizationDomain] = useState('');
  const [location, setLocation] = useState('San Francisco, CA');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !email.trim() || password.length < 8) {
      setError('Full name, valid email, and an 8+ character password are required.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await registerAccount({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        title: title.trim() || `${role.toUpperCase()} Member`,
        organizationName:
          role === 'hr' || role === 'company' ? organizationName.trim() || undefined : undefined,
        organizationDomain:
          role === 'hr' || role === 'company' ? organizationDomain.trim() || undefined : undefined,
        location: location.trim() || 'Remote',
      });
      navigate(ROLE_ROUTE[created.role], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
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
        className="mx-auto w-full max-w-lg"
      >
        <div className="mb-6 flex justify-center">
          <Link to="/">
            <BrandLogo showTagline />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">Create your OfferTrust account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Provision your workspace backed by OfferTrust verification and consent controls.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Select Account Role
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {ROLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.role}
                    type="button"
                    onClick={() => setRole(opt.role)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                      role === opt.role
                        ? 'border-blue-600 bg-blue-50/50 text-blue-900 ring-2 ring-blue-500/15'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="mt-0.5 text-blue-600">{opt.icon}</span>
                    <div>
                      <p className="text-xs font-semibold">{opt.label}</p>
                      <p className="text-[11px] text-slate-500">{opt.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Password (min 8 characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Role / Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Senior Software Engineer"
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
            </div>

            {(role === 'hr' || role === 'company') && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Organization Name
                  </label>
                  <input
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="Acme Cloud Corp"
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Corporate Domain
                  </label>
                  <input
                    type="text"
                    value={organizationDomain}
                    onChange={(e) => setOrganizationDomain(e.target.value)}
                    placeholder="acmecloud.com"
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700"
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
              {submitting ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/auth/login" className="font-semibold text-blue-600 hover:text-blue-700">
              Sign in
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};
