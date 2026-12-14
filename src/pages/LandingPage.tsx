import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  ChevronDown,
  Clock,
  Coins,
  Compass,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { getSkillIcon, ImageWithFallback } from '../components/ImageWithFallback';
import {
  COLLEGE_ROLL_NUMBER,
  type CategoryInfo,
  type CommunityStats,
  type Offer,
  type PageView,
} from '../types';

interface LandingPageProps {
  stats: CommunityStats | null;
  categories: CategoryInfo[];
  featuredOffers: Offer[];
  onNavigate: (page: PageView) => void;
  onSelectOffer: (offerId: string) => void;
  onExploreCategory: (categoryName: string) => void;
  onSelectMentor: (mentorId: string) => void;
}

const FAQ_ITEMS = [
  {
    q: 'How do time credits work on SkillSwap?',
    a: 'Every student starts with 10 credits. Booking a 30 or 60-minute session costs 1 to 5 credits, which are deducted immediately. Mentors receive those credits only after the session starts and is marked completed.',
  },
  {
    q: 'What happens if I need to cancel a booked session?',
    a: 'Cancelling at least 2 hours before the session start time (Asia/Kolkata) refunds 100% of your credits. Cancelling less than 2 hours before start refunds 50% rounded down via integer floor division, and frees the slot for other students.',
  },
  {
    q: 'Why can I only hold 3 active bookings at once?',
    a: 'The 3-active-booking cap keeps calendar slots fair across the campus and prevents any single learner from hoarding limited mentor availability.',
  },
  {
    q: 'Can I switch between Learner and Mentor roles?',
    a: 'Yes. Every member can both book skills from peers and publish their own skill offers with future time slots on the Mentor Desk.',
  },
];

export function LandingPage({
  stats,
  categories,
  featuredOffers,
  onNavigate,
  onSelectOffer,
  onExploreCategory,
  onSelectMentor,
}: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showAllCategories, setShowAllCategories] = useState(true);

  const visibleCategories = showAllCategories ? categories : categories.slice(0, 8);

  return (
    <div className="space-y-14 pb-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 dark:border-slate-800 dark:bg-slate-900/95">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-violet-600/20 via-blue-500/15 to-cyan-400/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-gradient-to-tr from-blue-600/15 via-violet-500/10 to-transparent blur-3xl"
        />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            {/* Student Identification Badge */}
            <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs font-medium text-violet-700 dark:border-violet-400/30 dark:bg-violet-500/15 dark:text-violet-200">
              <span className="font-semibold">Developed by Student</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-bold tabular-nums">
                College Roll No: {COLLEGE_ROLL_NUMBER}
              </span>
            </div>

            <h2 className="mt-5 max-w-2xl text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Your Skills Have Value.{' '}
              <span className="bg-gradient-to-r from-blue-500 via-violet-500 to-cyan-400 bg-clip-text text-transparent">
                Start Sharing Them.
              </span>
            </h2>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Teach what you know. Learn what you love. Exchange knowledge across 20
              academic and creative disciplines using time credits instead of money.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('marketplace')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-transform hover:-translate-y-0.5 hover:from-blue-500 hover:to-violet-500"
              >
                <Compass className="h-4 w-4" />
                <span>Explore Marketplace</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <span>Learning Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5"
          >
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 shadow-lg dark:border-slate-700">
              <ImageWithFallback
                src="/src/assets/images/hero_peer_learning_1797238566065.jpg"
                alt="Students teaching and learning together in a campus workspace"
                className="aspect-video w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent p-5">
                <p className="text-xs font-medium text-cyan-300">
                  Learn Together. Teach Together. Grow Together.
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  10 starting credits per student · Verified atomic booking ledger
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Demo Database Statistics */}
      <section aria-label="Live community statistics" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-slate-700 dark:text-slate-300">
            Live Platform Metrics
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Live SQLite demo database statistics
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Available Skills</span>
              <BookOpen className="h-4 w-4 text-blue-500" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats?.total_offers ?? '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Across 20 skill categories
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Active Demo Members</span>
              <Users className="h-4 w-4 text-violet-500" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats?.active_members ?? '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Learners &amp; mentors
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Completed Sessions</span>
              <Award className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats?.completed_sessions ?? '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Credits settled to mentors
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Open 7-Day Slots</span>
              <Calendar className="h-4 w-4 text-cyan-500" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats?.total_open_slots ?? '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Bookable IST time windows
            </p>
          </div>
        </div>
      </section>

      {/* 20 Skill Categories Visual Discovery Grid */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Explore 20 Skill Categories
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Click any category to explore live peer-mentoring offers filtered to that field.
            </p>
          </div>
          {categories.length > 8 && (
            <button
              type="button"
              onClick={() => setShowAllCategories((v) => !v)}
              className="whitespace-nowrap text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              {showAllCategories ? 'Show Top 8 Categories' : `Show All ${categories.length} Categories`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleCategories.map((cat) => {
            const Icon = getSkillIcon(cat.icon);
            return (
              <motion.article
                key={cat.slug}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.16 }}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-blue-500/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500/50"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                  <ImageWithFallback
                    src={cat.image_url}
                    alt={`${cat.name} peer skill mentoring`}
                    fallbackLabel={cat.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5">
                    <div className="flex items-center gap-2 text-white">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15 backdrop-blur-sm">
                        <Icon className="h-3.5 w-3.5 text-cyan-300" />
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-200">
                        {cat.offer_count} {cat.offer_count === 1 ? 'skill' : 'skills'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {cat.name}
                    </h4>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {cat.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onExploreCategory(cat.name)}
                    className="mt-4 inline-flex items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-600 hover:bg-blue-600 hover:text-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-blue-500 dark:hover:bg-blue-600"
                  >
                    <span>Explore Category</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* Featured Skills (Real Database Offers with Images) */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Featured Peer Offers
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              High-demand student mentoring sessions ready for instant IST slot booking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            <span>Browse all {stats?.total_offers ?? featuredOffers.length} skills</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {featuredOffers.slice(0, 6).map((offer) => (
            <motion.article
              key={offer.id}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.15 }}
              className="group flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                  <ImageWithFallback
                    src={offer.image_url}
                    alt={`${offer.title} — ${offer.category}`}
                    fallbackLabel={offer.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-4 text-xs text-slate-200">
                    <span className="truncate font-medium">
                      {offer.category} · {offer.level}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono font-semibold tabular-nums text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {offer.rating_count > 0 ? offer.average_rating.toFixed(1) : 'New'}
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {offer.title}
                  </h4>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                    {offer.description}
                  </p>

                  <button
                    type="button"
                    onClick={() => onSelectMentor(offer.mentor_id)}
                    className="mt-4 flex items-center gap-2 text-left text-xs font-medium text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                  >
                    <img
                      src={offer.mentor_avatar_url}
                      alt={offer.mentor_name}
                      referrerPolicy="no-referrer"
                      className="h-6 w-6 rounded-full border border-slate-200 object-cover object-top dark:border-slate-700"
                    />
                    <span>Mentor: {offer.mentor_name}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {offer.duration_minutes}m
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    <Coins className="h-3.5 w-3.5 text-blue-500" />
                    {offer.credit_cost} cr
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectOffer(offer.id)}
                  className="whitespace-nowrap text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Inspect Offer →
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* How SkillSwap Works */}
      <section className="space-y-6">
        <div>
          <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            How SkillSwap Works
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            A balanced peer economy where every hour of mentoring funds your next session.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
              01. Discover &amp; Book
            </p>
            <h4 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
              Reserve an Open IST Slot
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Explore 30+ campus skills across 20 categories, check mentor ratings, and book an
              available 30 or 60-minute slot using your 10 starter time credits.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <p className="font-mono text-xs font-semibold text-violet-600 dark:text-violet-400">
              02. Learn &amp; Rate
            </p>
            <h4 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
              Complete &amp; Review Sessions
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Coordinate via session messaging, complete the mentoring session, and unlock
              learning badges while submitting a 1–5 star rating for your mentor.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <p className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400">
              03. Teach &amp; Earn
            </p>
            <h4 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
              Publish Skills on Mentor Desk
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Share what you excel at—from Python and AI to UI/UX or Finance—and
              earn time credits whenever you complete a mentoring session.
            </p>
          </div>
        </div>
      </section>

      {/* Why SkillSwap & How Credits Work */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-600 dark:text-violet-400">
            <ShieldCheck className="h-4 w-4" />
            <span>Why SkillSwap &amp; Community Benefits</span>
          </div>
          <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
            Built for Fair, Accountable Peer Mentoring
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <li>• Zero monetary barrier — every student receives 10 starter time credits.</li>
            <li>• Atomic slot locking prevents double-booking and protects schedule integrity.</li>
            <li>• Time-overlap detection and 3-booking limits ensure reliable attendance.</li>
            <li>• Dual-role participation lets learners become mentors on the same account.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
            <Coins className="h-4 w-4" />
            <span>How Credits Work</span>
          </div>
          <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
            Mathematical Ledger Consistency
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Every credit movement is recorded as a <span className="font-mono">BOOKING</span>,{' '}
            <span className="font-mono">REFUND</span>, or{' '}
            <span className="font-mono">EARNING</span> entry in SQLite. Balances always satisfy{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              Balance = 10 + Sum(Ledger)
            </span>
            .
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Inspect Credit Wallet
            </button>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              View Leaderboards
            </button>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Frequently Asked Questions
        </h3>
        <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer with Roll Number */}
      <footer className="flex flex-col justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center dark:border-slate-800 dark:text-slate-400">
        <div>
          <p className="font-semibold text-slate-900 dark:text-slate-200">
            SkillSwap — Learn Together. Teach Together. Grow Together.
          </p>
          <p className="mt-1">
            Developed by Student ·{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
              College Roll No: {COLLEGE_ROLL_NUMBER}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="hover:text-slate-900 dark:hover:text-white"
          >
            Marketplace
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="hover:text-slate-900 dark:hover:text-white"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => onNavigate('mentor-desk')}
            className="hover:text-slate-900 dark:hover:text-white"
          >
            Mentor Desk
          </button>
        </div>
      </footer>
    </div>
  );
}
