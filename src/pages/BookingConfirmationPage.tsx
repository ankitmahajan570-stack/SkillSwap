import { CalendarCheck, CheckCircle2, Coins, Compass } from 'lucide-react';
import type { Booking, Member, PageView } from '../types';
import { formatISTDate, formatISTTime } from '../utils/formatters';

interface BookingConfirmationPageProps {
  booking: Booking | null;
  currentMember: Member | null;
  onNavigate: (page: PageView) => void;
}

export function BookingConfirmationPage({
  booking,
  currentMember,
  onNavigate,
}: BookingConfirmationPageProps) {
  if (!booking) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No active booking confirmation selected.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('marketplace')}
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Browse Marketplace
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-7 w-7 shrink-0" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider">
              Booking Confirmed
            </p>
            <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              Your session is scheduled
            </h2>
          </div>
        </div>

        <dl className="mt-6 divide-y divide-slate-100 border-y border-slate-100 text-sm dark:divide-slate-800 dark:border-slate-800">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-slate-500 dark:text-slate-400">Booking ID</dt>
            <dd className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {booking.id}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-slate-500 dark:text-slate-400">Skill Topic</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {booking.skill_title} ({booking.level})
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-slate-500 dark:text-slate-400">Mentor</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">
              {booking.mentor_name}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-slate-500 dark:text-slate-400">Learner</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">
              {booking.learner_name}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-slate-500 dark:text-slate-400">Date (IST)</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">
              {formatISTDate(booking.start_time)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-slate-500 dark:text-slate-400">Time Window</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatISTTime(booking.start_time)} – {formatISTTime(booking.end_time)} ({booking.duration_minutes}m)
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-slate-500 dark:text-slate-400">Credits Debited</dt>
            <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              -{booking.credits_cost} credits
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-slate-500 dark:text-slate-400">Updated Wallet Balance</dt>
            <dd className="font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
              {currentMember?.wallet_balance ?? '—'} credits
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('sessions')}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <CalendarCheck className="h-4 w-4" />
            <span>Go to My Sessions</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wallet')}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Coins className="h-4 w-4" />
            <span>View Wallet Ledger</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Compass className="h-4 w-4" />
            <span>Back to Marketplace</span>
          </button>
        </div>
      </div>
    </div>
  );
}
