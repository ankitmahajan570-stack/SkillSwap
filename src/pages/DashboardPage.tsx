import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  Check,
  Coins,
  Compass,
  GraduationCap,
  Sparkles,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getSkillIcon } from '../components/ImageWithFallback';
import {
  COLLEGE_ROLL_NUMBER,
  type AchievementItem,
  type Booking,
  type CategoryInfo,
  type Member,
  type MemberAnalytics,
  type PageView,
  type RecommendationItem,
  type WalletSummary,
} from '../types';
import {
  formatISTDate,
  formatISTDateTime,
  formatISTTime,
  getShortBookingId,
} from '../utils/formatters';

interface DashboardPageProps {
  member: Member | null;
  wallet: WalletSummary | null;
  bookings: Booking[];
  analytics: MemberAnalytics | null;
  recommendations: RecommendationItem[];
  achievements: AchievementItem[];
  categories: CategoryInfo[];
  memberInterests: string[];
  loading: boolean;
  onNavigate: (page: PageView) => void;
  onSelectOffer: (offerId: string) => void;
  onUpdateInterests: (categories: string[]) => Promise<void>;
  onOpenAuth?: (tab: 'login' | 'register') => void;
}

export function DashboardPage({
  member,
  wallet,
  bookings,
  analytics,
  recommendations,
  achievements,
  categories,
  memberInterests,
  loading,
  onNavigate,
  onSelectOffer,
  onUpdateInterests,
  onOpenAuth,
}: DashboardPageProps) {
  const [savingInterests, setSavingInterests] = useState(false);

  const upcomingLearnerBookings = bookings.filter(
    (b) => b.learner_id === member?.id && b.status === 'BOOKED'
  );
  const recentTransactions = wallet?.transactions.slice(0, 5) || [];
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const chartData = [
    {
      name: 'Balance',
      credits: analytics?.current_balance ?? wallet?.current_balance ?? 0,
      fill: '#3b82f6',
    },
    {
      name: 'Earned',
      credits: analytics?.credits_earned ?? wallet?.total_earned ?? 0,
      fill: '#10b981',
    },
    {
      name: 'Spent',
      credits: analytics?.credits_spent ?? wallet?.total_spent ?? 0,
      fill: '#8b5cf6',
    },
    {
      name: 'Refunded',
      credits: analytics?.credits_refunded ?? wallet?.total_refunds ?? 0,
      fill: '#f59e0b',
    },
  ];

  const categoryChartData = (analytics?.category_activity || []).slice(0, 6).map((c) => ({
    name: c.category.length > 14 ? `${c.category.slice(0, 12)}…` : c.category,
    sessions: c.sessions,
    credits: c.credits,
  }));

  const handleToggleInterest = async (categoryName: string) => {
    if (savingInterests) return;
    const exists = memberInterests.includes(categoryName);
    const next = exists
      ? memberInterests.filter((c) => c !== categoryName)
      : [...memberInterests, categoryName];
    setSavingInterests(true);
    try {
      await onUpdateInterests(next);
    } finally {
      setSavingInterests(false);
    }
  };

  if (!member && !loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <GraduationCap className="mx-auto h-9 w-9 text-blue-600 dark:text-blue-400" />
        <h2 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
          Sign In to Access Your SkillSwap Dashboard
        </h2>
        <p className="mx-auto mt-1 max-w-lg text-sm text-slate-600 dark:text-slate-400">
          View your credit flow analytics, personalized recommendations, learning interests, and unlocked peer-mentoring badges.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {onOpenAuth && (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Create Account (+10 cr)
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Browse Marketplace
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Developed by Student</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold tabular-nums text-violet-600 dark:text-violet-400">
                College Roll No: {COLLEGE_ROLL_NUMBER}
              </span>
              <span aria-hidden="true">·</span>
              <span>Asia/Kolkata (IST)</span>
            </div>

            <h2 className="mt-4 max-w-xl text-balance font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {member ? `Welcome back, ${member.name}.` : 'Welcome to SkillSwap.'}
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              Track your learning progress, credit ledger, earned badges, and personalized skill
              recommendations across all 20 campus skill categories.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('marketplace')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Compass className="h-4 w-4" />
              <span>Browse Marketplace</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('mentor-desk')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <GraduationCap className="h-4 w-4" />
              <span>Open Mentor Desk</span>
            </button>
          </div>
        </div>

        <div className="relative min-h-[220px] overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:col-span-5 dark:border-slate-800 dark:bg-slate-800">
          <img
            src="/src/assets/images/hero_peer_learning_1797238566065.jpg"
            alt="College students mentoring each other at a campus study table"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover lg:h-full"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-5">
            <p className="text-xs font-medium text-slate-200">
              {member ? `${member.department} · ${member.year_of_study}` : 'Campus Peer Network'}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-white">
              {member?.bio || 'Learn together and grow skills with peers.'}
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column Learning & Wallet KPI Strip */}
      <section
        aria-label="Member summary metrics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Wallet Balance</span>
            <Coins className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {loading && !wallet ? '—' : `${wallet?.current_balance ?? member?.wallet_balance ?? 0} cr`}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('wallet')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            <span>View ledger</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Sessions Attended</span>
            <BookOpen className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {loading && !analytics ? '—' : analytics?.sessions_attended ?? 0}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {analytics?.skills_learned_count ?? 0} unique skills learned
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Skills Taught</span>
            <GraduationCap className="h-4 w-4 text-violet-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {loading && !analytics ? '—' : analytics?.skills_taught ?? 0}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('mentor-desk')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            <span>Mentor desk ({member?.offers_count ?? 0} offers)</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Active Bookings</span>
            <CalendarCheck className="h-4 w-4 text-cyan-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {loading && !member ? '—' : `${upcomingLearnerBookings.length} / 3`}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('sessions')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            <span>Manage sessions</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </section>

      {/* Analytics Charts + Personalized Recommendations */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Credit Flow Analytics
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Real-time breakdown from your SQLite wallet ledger
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {member?.name}
            </span>
          </div>

          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="credits" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-500" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Smart Skill Recommendations
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('marketplace')}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Browse all
            </button>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Ranked from your saved interests, completed sessions, and open slots
          </p>

          {recommendations.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              No open recommendations available right now.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {recommendations.map((rec) => (
                <div
                  key={rec.offer.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {rec.offer.title}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        · {rec.offer.mentor_name}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {rec.reason}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {rec.offer.rating_count > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-amber-500">
                        <Star className="h-3 w-3 fill-amber-400" />
                        {rec.offer.average_rating.toFixed(1)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectOffer(rec.offer.id)}
                      className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {rec.offer.credit_cost} cr →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Learning Interests + Category Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Your Learning Interests
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Select categories to personalize your recommendations (persisted in SQLite)
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {memberInterests.length} selected
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((cat) => {
              const selected = memberInterests.includes(cat.name);
              return (
                <button
                  key={cat.slug}
                  type="button"
                  disabled={savingInterests}
                  onClick={() => handleToggleInterest(cat.name)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-violet-600 bg-violet-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {selected && <Check className="h-3 w-3" />}
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Category Activity Breakdown
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Active &amp; completed sessions grouped by category
          </p>

          {categoryChartData.length === 0 ? (
            <div className="mt-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Book or teach a session to populate your category chart.
              </p>
            </div>
          ) : (
            <div className="mt-4 h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.5rem',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="sessions" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Achievements & Gamification Progress */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Achievements &amp; Milestones
            </h3>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
            {unlockedCount} / {achievements.length} unlocked
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {achievements.map((ach) => {
            const Icon = getSkillIcon(ach.icon);
            return (
              <div
                key={ach.id}
                className={`rounded-xl border p-4 transition-colors ${
                  ach.unlocked
                    ? 'border-emerald-500/40 bg-emerald-50/60 dark:border-emerald-500/40 dark:bg-emerald-950/25'
                    : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      ach.unlocked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      ach.unlocked
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {ach.unlocked ? 'Unlocked' : `${ach.progress_percent}%`}
                  </span>
                </div>
                <h4 className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                  {ach.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {ach.description}
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full transition-all ${
                      ach.unlocked ? 'bg-emerald-500' : 'bg-blue-500'
                    }`}
                    style={{ width: `${ach.progress_percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Upcoming Sessions + Recent Transactions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Sessions
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sessions')}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              View all
            </button>
          </div>

          {upcomingLearnerBookings.length === 0 ? (
            <div className="mt-6 border-t border-slate-100 pt-6 text-center dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No upcoming booked sessions yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('marketplace')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Explore Skill Marketplace
              </button>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {upcomingLearnerBookings.slice(0, 4).map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {b.skill_title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Mentor: {b.mentor_name} · {formatISTDate(b.start_time)} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatISTTime(b.start_time)}
                      </span>
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {b.credits_cost} cr
                    </p>
                    <p className="font-mono text-[11px] text-slate-400">
                      #{getShortBookingId(b.id)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Credit Activity
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Full ledger
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="mt-6 border-t border-slate-100 pt-6 text-center dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No ledger transactions yet. Starting balance is 10 credits.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {recentTransactions.map((tx) => {
                const isPositive = tx.amount >= 0;
                return (
                  <div key={tx.id} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {tx.description}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {tx.transaction_type} · {formatISTDateTime(tx.created_at)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
                        isPositive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isPositive ? `+${tx.amount}` : tx.amount} cr
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
