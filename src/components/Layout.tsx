import {
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  Coins,
  Compass,
  GraduationCap,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Trophy,
  User,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent, type ReactNode } from 'react';
import type { AppNotification, AuthMember, Member, PageView } from '../types';
import { formatISTTime } from '../utils/formatters';

interface LayoutProps {
  currentPage: PageView;
  onNavigate: (page: PageView) => void;
  members: Member[];
  currentMember: Member | null;
  authMember: AuthMember | null;
  demoModeEnabled: boolean;
  onSelectMember: (memberId: string) => void;
  onOpenAuth: (tab: 'login' | 'register') => void;
  onSignOut: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onRequestResetDemo: () => void;
  notifications: AppNotification[];
  onMarkNotificationRead: (notificationId: string) => void;
  onMarkAllNotificationsRead: () => void;
  unreadMessagesCount: number;
  onGlobalSearch: (query: string) => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: PageView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'marketplace', label: 'Marketplace', icon: Compass },
  { id: 'wallet', label: 'Wallet', icon: Coins },
  { id: 'sessions', label: 'My Sessions', icon: CalendarCheck },
  { id: 'mentor-desk', label: 'Mentor Desk', icon: GraduationCap },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'about', label: 'How It Works', icon: HelpCircle },
];

const MOBILE_NAV_ITEMS: { id: PageView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'marketplace', label: 'Skills', icon: Compass },
  { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
  { id: 'sessions', label: 'Sessions', icon: CalendarCheck },
  { id: 'mentor-desk', label: 'Mentor', icon: GraduationCap },
];

const PAGE_TITLES: Record<PageView, string> = {
  home: 'Home',
  dashboard: 'Dashboard',
  marketplace: 'Skill Marketplace',
  'offer-details': 'Skill Details',
  'mentor-profile': 'Mentor Profile',
  'booking-confirmation': 'Booking Confirmation',
  wallet: 'Credit Wallet',
  sessions: 'My Sessions',
  'mentor-desk': 'Mentor Desk',
  calendar: 'Calendar',
  leaderboard: 'Leaderboards',
  profile: 'Profile',
  about: 'How It Works',
};

export function Layout({
  currentPage,
  onNavigate,
  members,
  currentMember,
  authMember,
  demoModeEnabled,
  onSelectMember,
  onOpenAuth,
  onSignOut,
  darkMode,
  onToggleDarkMode,
  onRequestResetDemo,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  unreadMessagesCount,
  onGlobalSearch,
  children,
}: LayoutProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');

  const activeNav =
    currentPage === 'offer-details' ||
    currentPage === 'booking-confirmation' ||
    currentPage === 'mentor-profile'
      ? 'marketplace'
      : currentPage;

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onGlobalSearch(globalQuery.trim());
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white px-4 py-6 dark:border-slate-800 dark:bg-slate-900 lg:flex">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2.5 px-2 text-left"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                <BookOpen className="h-4 w-4" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                SkillSwap
              </span>
            </button>

            <nav aria-label="Main navigation" className="mt-7 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                const showMsgBadge =
                  item.id === 'sessions' && unreadMessagesCount > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className={`relative flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="active-sidebar-pill"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {showMsgBadge && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-blue-600 text-white'
                        }`}
                      >
                        {unreadMessagesCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
            {authMember && currentMember ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <img
                    src={currentMember.avatar_url}
                    alt={currentMember.name}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover object-top dark:border-slate-700"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {currentMember.name}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {currentMember.year_of_study} ·{' '}
                      <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                        {currentMember.wallet_balance} cr
                      </span>
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>Register (+10 cr)</span>
                </button>
              </div>
            )}

            {demoModeEnabled && authMember && (
              <button
                type="button"
                onClick={onRequestResetDemo}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span>Reset Demo Data</span>
              </button>
            )}
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="flex items-center gap-2 lg:hidden"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                  <BookOpen className="h-3.5 w-3.5" />
                </div>
                <span className="font-display text-base font-bold text-slate-900 dark:text-white whitespace-nowrap">
                  SkillSwap
                </span>
              </button>
              <span className="hidden text-sm text-slate-400 lg:inline dark:text-slate-500">
                SkillSwap
              </span>
              <span className="hidden text-slate-300 lg:inline dark:text-slate-700">/</span>
              <h1 className="truncate font-display text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
                {PAGE_TITLES[currentPage]}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {/* Quick Global Search */}
              <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
                <label htmlFor="global-skill-search" className="sr-only">
                  Search skills or mentors
                </label>
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  id="global-skill-search"
                  type="text"
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Quick search skills..."
                  className="w-44 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:w-56 focus:border-blue-600 focus:bg-white focus:outline-none transition-all dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </form>

              {/* Account / Demo Member Switcher */}
              {demoModeEnabled && authMember ? (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="member-switcher" className="sr-only">
                    Select demo member
                  </label>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800">
                    {currentMember && (
                      <img
                        src={currentMember.avatar_url}
                        alt={currentMember.name}
                        referrerPolicy="no-referrer"
                        className="h-6 w-6 shrink-0 rounded-full object-cover object-top"
                      />
                    )}
                    <select
                      id="member-switcher"
                      value={currentMember?.id || ''}
                      onChange={(e) => onSelectMember(e.target.value)}
                      className="max-w-[160px] bg-transparent text-xs font-medium text-slate-900 focus:outline-none sm:max-w-none sm:text-sm dark:text-slate-100"
                    >
                      {members
                        .filter((m) =>
                          ['mem-ankit', 'mem-rahul', 'mem-priya', 'mem-aman', 'mem-neha'].includes(m.id) ||
                          m.id === currentMember?.id
                        )
                        .map((m) => (
                          <option
                            key={m.id}
                            value={m.id}
                            className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                          >
                            {m.name} ({m.wallet_balance} credits)
                          </option>
                        ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    title="Register or Sign In with Email"
                    className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Auth</span>
                  </button>
                </div>
              ) : authMember && currentMember ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('profile')}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <img
                      src={currentMember.avatar_url}
                      alt={currentMember.name}
                      className="h-6 w-6 rounded-full object-cover object-top"
                    />
                    <span className="hidden sm:inline">{currentMember.name}</span>
                    <span className="font-mono text-blue-600 dark:text-blue-400">
                      {currentMember.wallet_balance} cr
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    aria-label="Sign out"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Register</span>
                  </button>
                </div>
              )}

              {/* Persistent Notifications Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Activity notifications"
                  className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 font-mono text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Notifications ({unreadCount} unread)
                      </span>
                      <div className="flex items-center gap-3">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={onMarkAllNotificationsRead}
                            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Mark all read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                        No persistent notifications yet.
                      </p>
                    ) : (
                      <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                        {notifications.slice(0, 10).map((n) => (
                          <li key={n.id} className="py-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (!n.is_read) onMarkNotificationRead(n.id);
                              }}
                              className={`w-full rounded-md px-1.5 py-1 text-left transition-colors ${
                                !n.is_read
                                  ? 'bg-blue-50/70 dark:bg-blue-950/30'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                  {n.title}
                                </p>
                                {!n.is_read && (
                                  <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                    New
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                                {n.message}
                              </p>
                              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                                {formatISTTime(n.created_at)} IST
                              </p>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Dark / Light Mode Toggle */}
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white/95 px-2 backdrop-blur-sm lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex min-w-[56px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
