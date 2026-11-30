import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  FileKey2,
  Fingerprint,
  Heart,
  KeyRound,
  Lock,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { BrandLogo } from '../../components/layout/BrandLogo';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { useOfferTrust } from '../../store/offerTrustContext';
import { UserRole } from '../../types/domain';

const ROLE_HOME: Record<UserRole, string> = {
  candidate: '/candidate/overview',
  hr: '/hr/overview',
  company: '/company/overview',
  admin: '/admin/overview',
};

const ROLE_CARDS: {
  role: UserRole;
  badge: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  highlights: string[];
}[] = [
    {
      role: 'candidate',
      badge: 'Candidate Portal',
      title: 'Candidates',
      subtitle: 'Own your offer record & share only what you consent to.',
      icon: <QrCode className="h-5 w-5 text-blue-600" />,
      highlights: [
        'PDF offer upload with OCR & SHA-256 fingerprinting',
        'Portable Offer Passport with signed QR verification',
        'Field-level salary, equity & access revocation controls',
      ],
    },
    {
      role: 'hr',
      badge: 'HR Verification',
      title: 'HR Professionals',
      subtitle: 'Verify competing offers without guesswork or friction.',
      icon: <UserCheck className="h-5 w-5 text-indigo-600" />,
      highlights: [
        'Consent-gated candidate & passport lookups',
        'Privacy-protected compensation percentile insights',
        'Discrepancy detection & fraud alert escalation',
      ],
    },
    {
      role: 'company',
      badge: 'Issuer Workspace',
      title: 'Companies',
      subtitle: 'Issue signed offer letters and confirm candidate submissions.',
      icon: <Building2 className="h-5 w-5 text-emerald-600" />,
      highlights: [
        'Official PDF generation with signed Passport tokens',
        'Confirm or flag candidate-uploaded offer PDFs',
        'Acceptance analytics & organization KYB verification',
      ],
    },
    {
      role: 'admin',
      badge: 'TrustOps Governance',
      title: 'TrustOps Admins',
      subtitle: 'Govern platform integrity, investigations, and appeals.',
      icon: <ShieldCheck className="h-5 w-5 text-slate-900" />,
      highlights: [
        'Organization KYB approvals & user governance',
        'Investigation case console & blacklist registry',
        'Reasoned appeal resolutions & complete audit logs',
      ],
    },
  ];

const SECURITY_PILLARS = [
  {
    icon: <KeyRound className="h-5 w-5 text-blue-600" />,
    title: 'HMAC-SHA256 Signed Passports',
    description:
      'Every Offer Passport token carries a cryptographic server signature checked on lookup to detect tampered links or forged payloads.',
  },
  {
    icon: <Fingerprint className="h-5 w-5 text-indigo-600" />,
    title: 'SHA-256 & Near-Duplicate Checks',
    description:
      'Uploaded PDFs are hashed and shingling-compared against existing submissions to surface exact duplicates and altered compensation sheets.',
  },
  {
    icon: <Lock className="h-5 w-5 text-emerald-600" />,
    title: 'Backend-Enforced Field Consent',
    description:
      'Salary, equity, bonus, and dates are redacted on the server before leaving the API, with time-bound grants and instant revocation.',
  },
  {
    icon: <FileKey2 className="h-5 w-5 text-slate-800" />,
    title: 'Private IDOR-Protected Storage',
    description:
      'Raw offer PDFs live outside public directories and stream exclusively to authorized candidates, issuing companies, and TrustOps admins.',
  },
];

const heroStagger = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const heroItem = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const } },
};

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { authenticatedUser } = useOfferTrust();
  const [previewShowComp, setPreviewShowComp] = useState(true);
  const [previewShowDates, setPreviewShowDates] = useState(true);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <button
              type="button"
              onClick={() => scrollToSection('roles')}
              className="transition-colors hover:text-slate-900"
            >
              Workspaces
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('workflow')}
              className="transition-colors hover:text-slate-900"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('security')}
              className="transition-colors hover:text-slate-900"
            >
              Trust &amp; Security
            </button>
          </nav>
          <div className="flex items-center gap-2.5">
            {authenticatedUser ? (
              <Button
                size="sm"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate(ROLE_HOME[authenticatedUser.role])}
              >
                Go to Dashboard
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate('/auth/login')}>
                  Sign in
                </Button>
                <Button size="sm" onClick={() => navigate('/auth/signup')}>
                  Get started
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main id="main-content">
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                'radial-gradient(circle at 75% 20%, rgba(37, 99, 235, 0.12), transparent 45%), radial-gradient(circle at 20% 80%, rgba(15, 23, 42, 0.06), transparent 40%)',
            }}
          />
          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8">
            <motion.div
              variants={heroStagger}
              initial="hidden"
              animate="visible"
              className="lg:col-span-6"
            >
              <motion.div variants={heroItem}>
                <Badge tone="blue" className="mb-5">
                  <Sparkles className="h-3 w-3" />
                  Recruitment Integrity Infrastructure
                </Badge>
              </motion.div>
              <motion.h1
                variants={heroItem}
                className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]"
              >
                Trust Every Offer. <br />
                <span className="text-blue-600">Verify Every Claim.</span>
              </motion.h1>
              <motion.p
                variants={heroItem}
                className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg"
              >
                OfferTrust gives candidates consent-first Offer Passports, equips HR teams to validate
                competing offers with cryptographic certainty, and enables employers and TrustOps
                teams to stop offer tampering before onboarding.
              </motion.p>
              <motion.div
                variants={heroItem}
                className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <Button
                  size="lg"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  onClick={() =>
                    navigate(
                      authenticatedUser ? ROLE_HOME[authenticatedUser.role] : '/auth/signup'
                    )
                  }
                >
                  {authenticatedUser ? 'Open My Workspace' : 'Create Account'}
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => navigate('/demo/candidate/overview')}
                >
                  Launch Demo Workspace
                </Button>
              </motion.div>
              <motion.div
                variants={heroItem}
                className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Consent-gated compensation fields
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  SHA-256 &amp; OCR document checks
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Signed QR Passports &amp; audit logs
                </span>
              </motion.div>
            </motion.div>

            {/* Interactive Passport Widget with gentle floating motion */}
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <motion.div
                animate={{ y: [0, -7, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 shadow-lg sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                      Offer Passport Preview
                    </p>
                    <p className="text-sm font-semibold text-slate-900">
                      OT-PASS-8841-VNT · Maya Lin
                    </p>
                  </div>
                  <Badge tone="emerald" dot>
                    Verified
                  </Badge>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="rounded-xl border border-slate-200 bg-white p-4 sm:col-span-8">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500">Employer &amp; Role</p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900">
                          VantaScale Cloud
                        </p>
                        <p className="text-xs text-slate-600">
                          Staff Distributed Systems Engineer (L6)
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Base Salary</span>
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={previewShowComp ? 'comp-on' : 'comp-off'}
                            initial={{ opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -3 }}
                            transition={{ duration: 0.14 }}
                            className="tabular-nums font-semibold text-slate-900"
                          >
                            {previewShowComp ? '$235,000 / yr' : 'Redacted by Candidate'}
                          </motion.span>
                        </AnimatePresence>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Annual Equity (4-yr)</span>
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={previewShowComp ? 'eq-on' : 'eq-off'}
                            initial={{ opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -3 }}
                            transition={{ duration: 0.14 }}
                            className="tabular-nums font-semibold text-slate-900"
                          >
                            {previewShowComp ? '$420,000 grant' : 'Redacted by Candidate'}
                          </motion.span>
                        </AnimatePresence>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Target Start Date</span>
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={previewShowDates ? 'dt-on' : 'dt-off'}
                            initial={{ opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -3 }}
                            transition={{ duration: 0.14 }}
                            className="tabular-nums font-medium text-slate-800"
                          >
                            {previewShowDates ? 'Jan 11, 2027' : 'Redacted by Candidate'}
                          </motion.span>
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>

                  <motion.div
                    whileHover={{ scale: 1.02 }}
                    transition={{ duration: 0.15 }}
                    className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-4 sm:col-span-4"
                  >
                    <QRCodeSVG
                      value={`${window.location.origin}/demo/verify/OT-PASS-8841-VNT`}
                      size={96}
                      bgColor="#FFFFFF"
                      fgColor="#0F172A"
                      level="M"
                    />
                    <span className="mt-2 font-mono text-[10px] text-slate-500">
                      Signed QR Token
                    </span>
                  </motion.div>
                </div>

                {/* Interactive Consent Toggles */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
                  <span className="text-xs font-medium text-slate-600">
                    Preview Candidate Consent Controls:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setPreviewShowComp((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${previewShowComp
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                    >
                      {previewShowComp ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                      Compensation
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setPreviewShowDates((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${previewShowDates
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                    >
                      {previewShowDates ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                      Start Dates
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Four Role Workspaces */}
        <section id="roles" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.35 }}
            className="max-w-2xl"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Four Dedicated Role Experiences
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Every stakeholder operates on one synchronized trust ledger
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              From candidate PDF ingestion and granular consent to employer attestation and TrustOps
              governance, every workflow stays verifiable and auditable.
            </p>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
            {ROLE_CARDS.map((card, idx) => (
              <motion.div
                key={card.role}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.3, delay: idx * 0.06 }}
                whileHover={{ y: -3 }}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition-shadow hover:border-slate-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
                      {card.icon}
                    </div>
                    <Badge tone="slate">{card.badge}</Badge>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">{card.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{card.subtitle}</p>
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    {card.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-xs text-slate-700 sm:text-sm">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-6">
                  <Button
                    variant="outline"
                    className="w-full justify-between"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                    onClick={() => navigate(card.role === 'admin' ? '/auth/login' : '/auth/signup')}
                  >
                    {card.role === 'admin' ? 'Sign in to TrustOps' : `Get Started as ${card.title}`}
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Workflow Architecture */}
        <section id="workflow" className="scroll-mt-20 border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.35 }}
              className="text-center"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                How OfferTrust Works
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Built for privacy, speed, and tamper resistance
              </h2>
            </motion.div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  icon: <FileCheck2 className="h-5 w-5" />,
                  bg: 'bg-blue-600',
                  title: '1. Issue or Upload Offer',
                  desc: 'Employers generate signed PDF offers directly, or candidates upload PDF offer letters for SHA-256 fingerprinting and OCR extraction.',
                },
                {
                  icon: <Lock className="h-5 w-5" />,
                  bg: 'bg-slate-900',
                  title: '2. Granular Candidate Consent',
                  desc: 'Candidates control whether base salary, equity grants, signing bonuses, or start dates appear on their QR Passport and can revoke access anytime.',
                },
                {
                  icon: <ShieldAlert className="h-5 w-5" />,
                  bg: 'bg-rose-600',
                  title: '3. Discrepancy & TrustOps Review',
                  desc: 'When HR or Employers flag mismatched compensation or suspicious documents, alerts escalate to TrustOps Investigations, Blacklist Registry, and Appeals.',
                },
              ].map((step, idx) => (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: idx * 0.08 }}
                  whileHover={{ y: -2 }}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 transition-shadow hover:shadow-sm"
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-white ${step.bg}`}
                  >
                    {step.icon}
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust & Security Architecture */}
        <section
          id="security"
          className="scroll-mt-20 border-t border-slate-200 bg-slate-50 py-16"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.35 }}
              className="max-w-2xl"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Trust &amp; Security
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Defense-in-depth for sensitive compensation data
              </h2>
              <p className="mt-3 text-sm text-slate-600 sm:text-base">
                Every offer document, verification lookup, and consent change is protected by
                server-side access controls and immutable audit logging.
              </p>
            </motion.div>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {SECURITY_PILLARS.map((pillar, idx) => (
                <motion.div
                  key={pillar.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.28, delay: idx * 0.06 }}
                  whileHover={{ y: -2 }}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-shadow hover:shadow-sm"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
                    {pillar.icon}
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-slate-900">{pillar.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {pillar.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Enterprise Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <BrandLogo showTagline />
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-500">
                Cryptographic offer verification, consent-first candidate passports, and TrustOps
                fraud governance built for modern recruiting teams.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                  Platform
                </h4>
                <ul className="mt-3 space-y-2 text-xs text-slate-600">
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('roles')}
                      className="hover:text-blue-600"
                    >
                      Workspaces
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('workflow')}
                      className="hover:text-blue-600"
                    >
                      How It Works
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('security')}
                      className="hover:text-blue-600"
                    >
                      Trust &amp; Security
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                  Roles
                </h4>
                <ul className="mt-3 space-y-2 text-xs text-slate-600">
                  <li>Candidates</li>
                  <li>HR Professionals</li>
                  <li>Issuing Companies</li>
                  <li>TrustOps Admins</li>
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                  Compliance
                </h4>
                <ul className="mt-3 space-y-2 text-xs text-slate-600">
                  <li>SHA-256 Fingerprinting</li>
                  <li>Field-Level Consent</li>
                  <li>Audit Trail Logging</li>
                  <li>
                    <Link to="/demo/candidate/overview" className="text-blue-600 hover:underline">
                      Launch Demo Workspace
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} OfferTrust. All rights reserved.</p>
            <p className="inline-flex items-center gap-1">
              Made with <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" /> by Asad Ali
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
