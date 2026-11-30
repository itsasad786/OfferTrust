import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FilePlus2,
  FileText,
  FlaskConical,
  FolderSearch,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  QrCode,
  RotateCcw,
  Scale,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Upload,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { useOfferTrust } from '../../store/offerTrustContext';
import { UserRole } from '../../types/domain';
import { formatDateTime } from '../../utils/formatters';
import { SkeletonDashboard } from '../ui/Skeleton';
import { BrandLogo } from './BrandLogo';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
}

const ROLE_META: Record<
  UserRole,
  { label: string; badgeClass: string; defaultPath: string; items: NavItem[] }
> = {
  candidate: {
    label: 'Candidate',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    defaultPath: '/candidate/overview',
    items: [
      { label: 'Overview', to: '/candidate/overview', icon: <LayoutDashboard className="h-4 w-4" /> },
      { label: 'My Offers', to: '/candidate/offers', icon: <FileText className="h-4 w-4" /> },
      { label: 'Upload Offer', to: '/candidate/upload', icon: <Upload className="h-4 w-4" /> },
      { label: 'Offer Passport', to: '/candidate/passport', icon: <QrCode className="h-4 w-4" /> },
      { label: 'Sharing & Consent', to: '/candidate/sharing', icon: <Lock className="h-4 w-4" /> },
      { label: 'Verification History', to: '/candidate/history', icon: <History className="h-4 w-4" /> },
      { label: 'Notifications', to: '/candidate/notifications', icon: <Bell className="h-4 w-4" /> },
      { label: 'Profile', to: '/candidate/profile', icon: <UserCircle className="h-4 w-4" /> },
    ],
  },
  hr: {
    label: 'HR Professional',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    defaultPath: '/hr/overview',
    items: [
      { label: 'Overview', to: '/hr/overview', icon: <LayoutDashboard className="h-4 w-4" /> },
      { label: 'Candidate Search', to: '/hr/search', icon: <Search className="h-4 w-4" /> },
      { label: 'Offer Verification', to: '/hr/verify', icon: <ClipboardCheck className="h-4 w-4" /> },
      { label: 'Verification Requests', to: '/hr/requests', icon: <BadgeCheck className="h-4 w-4" /> },
      { label: 'Compensation Insights', to: '/hr/compensation', icon: <TrendingUp className="h-4 w-4" /> },
      { label: 'Fraud Alerts', to: '/hr/fraud-alerts', icon: <ShieldAlert className="h-4 w-4" /> },
      { label: 'Activity History', to: '/hr/activity', icon: <History className="h-4 w-4" /> },
    ],
  },
  company: {
    label: 'Company',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultPath: '/company/overview',
    items: [
      { label: 'Overview', to: '/company/overview', icon: <LayoutDashboard className="h-4 w-4" /> },
      { label: 'Issue New Offer', to: '/company/issue', icon: <FilePlus2 className="h-4 w-4" /> },
      { label: 'Issued Offers', to: '/company/offers', icon: <Briefcase className="h-4 w-4" /> },
      { label: 'Verify Submitted', to: '/company/verify-submitted', icon: <UserCheck className="h-4 w-4" /> },
      { label: 'Candidates', to: '/company/candidates', icon: <Users className="h-4 w-4" /> },
      { label: 'Org Verification', to: '/company/org-verification', icon: <Award className="h-4 w-4" /> },
      { label: 'Analytics', to: '/company/analytics', icon: <BarChart3 className="h-4 w-4" /> },
      { label: 'Audit Logs', to: '/company/audit-logs', icon: <ScrollText className="h-4 w-4" /> },
    ],
  },
  admin: {
    label: 'Administrator',
    badgeClass: 'bg-slate-900 text-white border-slate-900',
    defaultPath: '/admin/overview',
    items: [
      { label: 'Overview', to: '/admin/overview', icon: <LayoutDashboard className="h-4 w-4" /> },
      { label: 'Organizations', to: '/admin/organizations', icon: <Building2 className="h-4 w-4" /> },
      { label: 'Users', to: '/admin/users', icon: <Users className="h-4 w-4" /> },
      { label: 'Offer Verification', to: '/admin/offer-verification', icon: <ShieldCheck className="h-4 w-4" /> },
      { label: 'Fraud Reports', to: '/admin/fraud-reports', icon: <AlertTriangle className="h-4 w-4" /> },
      { label: 'Investigation Cases', to: '/admin/investigations', icon: <FolderSearch className="h-4 w-4" /> },
      { label: 'Blacklist Registry', to: '/admin/blacklist', icon: <ShieldBan className="h-4 w-4" /> },
      { label: 'Appeals', to: '/admin/appeals', icon: <Scale className="h-4 w-4" /> },
      { label: 'Audit Logs', to: '/admin/audit-logs', icon: <ScrollText className="h-4 w-4" /> },
    ],
  },
};

export const DashboardShell: React.FC<{
  role: UserRole;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}> = ({ role, title, subtitle, actions, children }) => {
  const {
    isDemoMode,
    isLoading,
    state,
    currentUser,
    switchRole,
    logoutLive,
    resetDemoData,
    markNotificationRead,
    markAllNotificationsRead,
  } = useOfferTrust();
  const navigate = useNavigate();
  const location = useLocation();
  const [tabletCollapsed, setTabletCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const prefix = isDemoMode ? '/demo' : '';
  const meta = ROLE_META[role];
  const roleNotifications = useMemo(
    () => state.notifications.filter((n) => n.targetRole === role),
    [state.notifications, role]
  );
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  const handleRoleSwitch = (nextRole: UserRole) => {
    switchRole(nextRole);
    setMobileMenuOpen(false);
    navigate(`${prefix}${ROLE_META[nextRole].defaultPath}`);
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    if (!isDemoMode && logoutLive) {
      await logoutLive();
    }
    navigate('/auth/login', { replace: true });
  };

  const renderNavLinks = (collapsed = false, onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {!collapsed && (
        <div className="mb-3 px-2">
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
          >
            {meta.label} Workspace
          </span>
        </div>
      )}
      {meta.items.map((item) => {
        const target = `${prefix}${item.to}`;
        const active = location.pathname === target;
        return (
          <NavLink
            key={target}
            to={target}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
              active
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            } ${collapsed ? 'justify-center px-2' : ''}`}
          >
            <span className={active ? 'text-blue-600' : 'text-slate-400'}>{item.icon}</span>
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );

  const stickyTopOffset = isDemoMode ? 'top-[37px]' : 'top-0';
  const sidebarHeight = isDemoMode ? 'h-[calc(100vh-37px)]' : 'h-screen';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      {/* Persistent Demo Sandbox Strip — ONLY shown inside Demo Workspace */}
      {isDemoMode && (
        <div className="sticky top-0 z-40 border-b border-slate-200 bg-slate-900 px-3 py-2 text-xs text-slate-200 sm:px-5">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-2 py-0.5 text-[11px] font-medium text-blue-300">
                <FlaskConical className="h-3 w-3" />
                Demo Sandbox
              </span>
              <span className="hidden text-slate-300 sm:inline">
                Simulated Records Only — No Live Cryptographic or Employer Verification
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="demo-role-switcher">
                Switch Demo Role
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1">
                <SlidersHorizontal className="h-3 w-3 text-slate-400" />
                <select
                  id="demo-role-switcher"
                  value={role}
                  onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
                  className="bg-transparent text-xs font-medium text-white focus:outline-none"
                >
                  <option value="candidate" className="bg-slate-900">
                    Candidate View
                  </option>
                  <option value="hr" className="bg-slate-900">
                    HR View
                  </option>
                  <option value="company" className="bg-slate-900">
                    Company View
                  </option>
                  <option value="admin" className="bg-slate-900">
                    Admin View
                  </option>
                </select>
              </div>
              <button
                type="button"
                onClick={resetDemoData}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700"
              >
                <RotateCcw className="h-3 w-3" />
                <span className="hidden sm:inline">Reset Demo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-[1600px]">
        {/* Desktop & Collapsible Tablet Sidebar */}
        <aside
          className={`sticky ${stickyTopOffset} hidden ${sidebarHeight} shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 md:flex ${
            tabletCollapsed ? 'w-[72px] lg:w-64' : 'w-60 lg:w-64'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-4">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2 text-left"
            >
              {tabletCollapsed ? (
                <div className="lg:hidden">
                  <BrandLogo size="sm" />
                </div>
              ) : null}
              <div className={tabletCollapsed ? 'hidden lg:block' : 'block'}>
                <BrandLogo size="sm" />
              </div>
            </button>
            <button
              type="button"
              onClick={() => setTabletCollapsed((v) => !v)}
              aria-label="Toggle tablet sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              {tabletCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="hidden flex-1 flex-col overflow-hidden lg:flex">{renderNavLinks(false)}</div>
          <div className="flex flex-1 flex-col overflow-hidden lg:hidden">
            {renderNavLinks(tabletCollapsed)}
          </div>

          {/* User Footer */}
          <div className="border-t border-slate-200/80 p-3">
            <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-semibold text-white">
                {currentUser.avatarInitials}
              </div>
              <div className={`min-w-0 flex-1 ${tabletCollapsed ? 'hidden lg:block' : 'block'}`}>
                <p className="truncate text-xs font-semibold text-slate-900">{currentUser.name}</p>
                <p className="truncate text-[11px] text-slate-500">
                  {currentUser.organizationName ?? currentUser.title}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title={isDemoMode ? 'Exit demo / Sign in' : 'Sign out'}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer Navigation */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
                onClick={() => setMobileMenuOpen(false)}
              />
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 320 }}
                className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl"
              >
                <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
                  <BrandLogo size="sm" />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {renderNavLinks(false, () => setMobileMenuOpen(false))}
                <div className="border-t border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{currentUser.name}</p>
                      <p className="text-xs text-slate-500">{currentUser.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="rounded-lg border border-slate-200 p-2 text-slate-600"
                    >
                      <LogOut className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Main Workspace Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className={`sticky ${stickyTopOffset} z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs`}>
            <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  aria-expanded={mobileMenuOpen}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 md:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="truncate text-xs text-slate-500 sm:text-sm">{subtitle}</p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                {actions && <div className="hidden sm:flex sm:items-center sm:gap-2">{actions}</div>}

                {/* Notification Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((v) => !v)}
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                    className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {notifOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setNotifOpen(false)}
                        />
                        <motion.div
                          initial={{ opacity: 0, y: 6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.98 }}
                          transition={{ duration: 0.14 }}
                          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl"
                        >
                          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                            <span className="text-sm font-semibold text-slate-900">
                              Notifications ({unreadCount} unread)
                            </span>
                            {unreadCount > 0 && (
                              <button
                                type="button"
                                onClick={() => markAllNotificationsRead(role)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                              >
                                <CheckCheck className="h-3.5 w-3.5" />
                                Mark all read
                              </button>
                            )}
                          </div>
                          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                            {roleNotifications.length === 0 ? (
                              <p className="px-4 py-6 text-center text-xs text-slate-500">
                                No notifications for this workspace.
                              </p>
                            ) : (
                              roleNotifications.map((n) => (
                                <button
                                  key={n.id}
                                  type="button"
                                  onClick={() => {
                                    markNotificationRead(n.id);
                                    setNotifOpen(false);
                                    navigate(`${prefix}${n.linkTo}`);
                                  }}
                                  className={`w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                                    !n.read ? 'bg-blue-50/40' : ''
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                                    {!n.read && (
                                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                                  <p className="mt-1 text-[10px] text-slate-400">
                                    {formatDateTime(n.timestamp)}
                                  </p>
                                </button>
                              ))
                            )}
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {actions && (
              <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2.5 sm:hidden">
                {actions}
              </div>
            )}
          </header>

          <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
            {isLoading && state.offers.length === 0 ? (
              <SkeletonDashboard />
            ) : (
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                {children}
              </motion.div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
