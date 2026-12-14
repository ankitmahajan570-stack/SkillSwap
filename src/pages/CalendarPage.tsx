import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Booking, Member, PageView } from '../types';
import { formatISTDate, formatISTTime } from '../utils/formatters';

interface CalendarPageProps {
  bookings: Booking[];
  currentMember: Member | null;
  onNavigate: (page: PageView) => void;
  onOpenAuth?: (tab: 'login' | 'register') => void;
}

function getISTDateKey(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
    new Date(iso)
  );
}

export function CalendarPage({
  bookings,
  currentMember,
  onNavigate,
  onOpenAuth,
}: CalendarPageProps) {
  const [monthOffset, setMonthOffset] = useState(0);

  const referenceDate = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  }, [monthOffset]);

  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const monthLabel = referenceDate.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();

  const activeOrCompleted = bookings.filter((b) => b.status !== 'CANCELLED');

  const bookingsByDate = useMemo(() => {
    const map: Record<string, Booking[]> = {};
    for (const b of activeOrCompleted) {
      const key = getISTDateKey(b.start_time);
      if (!map[key]) map[key] = [];
      map[key].push(b);
    }
    return map;
  }, [activeOrCompleted]);

  const calendarCells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  if (!currentMember) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <CalendarIcon className="mx-auto h-8 w-8 text-blue-600 dark:text-blue-400" />
        <h2 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
          Sign In to View Your IST Session Calendar
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Log in to view your monthly calendar of scheduled learning and mentoring sessions.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {onOpenAuth && (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Sign In
            </button>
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
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Session Calendar (IST)
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Monthly overview of {currentMember?.name}&apos;s upcoming and completed sessions as both Learner and Mentor.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m - 1)}
            aria-label="Previous month"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center font-display text-sm font-semibold text-slate-900 dark:text-white">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m + 1)}
            aria-label="Next month"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-2.5">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
          {calendarCells.map((day, idx) => {
            if (!day) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[92px] bg-slate-50/40 dark:bg-slate-950/30"
                />
              );
            }
            const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(
              day
            ).padStart(2, '0')}`;
            const dayBookings = bookingsByDate[dateKey] || [];

            return (
              <div key={dateKey} className="min-h-[92px] p-2">
                <p className="font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                  {day}
                </p>
                <div className="mt-1 space-y-1">
                  {dayBookings.map((b) => {
                    const isMentor = b.mentor_id === currentMember?.id;
                    return (
                      <div
                        key={b.id}
                        className={`rounded px-1.5 py-1 text-[11px] leading-tight ${
                          b.status === 'COMPLETED'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : isMentor
                              ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                              : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        <p className="truncate font-semibold">{b.skill_title}</p>
                        <p className="font-mono text-[10px] tabular-nums opacity-85">
                          {formatISTTime(b.start_time)} · {isMentor ? 'Mentor' : 'Learner'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chronological Agenda */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Scheduled Agenda ({activeOrCompleted.length})
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Book another slot
          </button>
        </div>

        {activeOrCompleted.length === 0 ? (
          <div className="mt-6 border-t border-slate-100 pt-6 text-center dark:border-slate-800">
            <CalendarIcon className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              No scheduled sessions on your calendar yet.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {activeOrCompleted.map((b) => {
              const isMentor = b.mentor_id === currentMember?.id;
              return (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {b.skill_title}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        ({isMentor ? `Mentoring ${b.learner_name}` : `Learning from ${b.mentor_name}`})
                      </span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      {formatISTDate(b.start_time)} · {formatISTTime(b.start_time)} –{' '}
                      {formatISTTime(b.end_time)} IST
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {b.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
