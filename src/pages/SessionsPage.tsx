import { MessageSquare, Star } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { Booking, Member, PageView, UnreadMessagesSummary } from '../types';
import {
  formatISTDate,
  formatISTTime,
  getShortBookingId,
} from '../utils/formatters';

interface SessionsPageProps {
  bookings: Booking[];
  currentMember: Member | null;
  unreadMessages: UnreadMessagesSummary | null;
  loading: boolean;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onRateBooking: (bookingId: string, stars: number, comment: string) => Promise<void>;
  onOpenChat: (booking: Booking) => void;
  onNavigate: (page: PageView) => void;
  onOpenAuth?: (tab: 'login' | 'register') => void;
}

type StatusFilter = 'ALL' | 'BOOKED' | 'COMPLETED' | 'CANCELLED';

export function SessionsPage({
  bookings,
  currentMember,
  unreadMessages,
  loading,
  onCancelBooking,
  onRateBooking,
  onOpenChat,
  onNavigate,
  onOpenAuth,
}: SessionsPageProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [ratingTargetId, setRatingTargetId] = useState<string | null>(null);
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState<string>('');
  const [ratingSubmitting, setRatingSubmitting] = useState<boolean>(false);

  const learnerBookings = bookings.filter(
    (b) => b.learner_id === currentMember?.id
  );

  const filteredBookings =
    statusFilter === 'ALL'
      ? learnerBookings
      : learnerBookings.filter((b) => b.status === statusFilter);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await onCancelBooking(cancelTarget.id);
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  };

  const handleSubmitRating = async (bookingId: string) => {
    setRatingSubmitting(true);
    try {
      await onRateBooking(bookingId, ratingStars, ratingComment);
      setRatingTargetId(null);
      setRatingStars(5);
      setRatingComment('');
    } finally {
      setRatingSubmitting(false);
    }
  };

  if (!currentMember && !loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Sign In to Manage Your Sessions
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Log in to view upcoming booked sessions, calculate cancellation refunds, message mentors, and submit 1–5 star ratings.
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
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Booked Sessions
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Message mentors, cancel with automatic refund calculation, and rate completed sessions.
          </p>
        </div>

        {/* Segmented Filter Control */}
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {(['ALL', 'BOOKED', 'COMPLETED', 'CANCELLED'] as StatusFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Cancellation Rule Notice */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <span className="font-semibold text-slate-900 dark:text-white">Refund Policy:</span>{' '}
        Cancelling at least 2 hours before session start refunds 100% of credits. Cancelling less than 2 hours before start refunds 50% (rounded down).
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
            No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase() + ' '}sessions found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Browse the marketplace to reserve a session with a peer mentor.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            Browse Marketplace
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b) => {
            const isRatingOpen = ratingTargetId === b.id;
            const unread = unreadMessages?.unread_by_booking[b.id] || 0;

            return (
              <article
                key={b.id}
                className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">
                        Booking #{getShortBookingId(b.id)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{b.category}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          b.status === 'BOOKED'
                            ? 'text-blue-600 dark:text-blue-400'
                            : b.status === 'COMPLETED'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {b.skill_title}
                    </h3>

                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Mentor: <span className="font-medium">{b.mentor_name}</span> · Learner:{' '}
                      <span className="font-medium">{b.learner_name}</span>
                    </p>

                    <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatISTDate(b.start_time)} · {formatISTTime(b.start_time)} –{' '}
                      {formatISTTime(b.end_time)} IST ({b.duration_minutes}m) ·{' '}
                      {b.credits_cost} credits
                    </p>

                    {b.status === 'CANCELLED' && (
                      <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                        Refunded {b.refund_amount} {b.refund_amount === 1 ? 'credit' : 'credits'} to wallet
                      </p>
                    )}

                    {b.rating && (
                      <div className="pt-1 text-xs text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                          Your Rating: {b.rating.stars}/5
                        </span>
                        {b.rating.comment && (
                          <span className="ml-2 italic text-slate-500 dark:text-slate-400">
                            &ldquo;{b.rating.comment}&rdquo;
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenChat(b)}
                      className="relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Message</span>
                      {unread > 0 && (
                        <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 font-mono text-[10px] font-bold text-white">
                          {unread}
                        </span>
                      )}
                    </button>

                    {b.can_cancel && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(b)}
                        className="whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                      >
                        Cancel ({b.estimated_refund} cr refund)
                      </button>
                    )}

                    {b.can_rate && !isRatingOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setRatingTargetId(b.id);
                          setRatingStars(5);
                          setRatingComment('');
                        }}
                        className="whitespace-nowrap rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
                      >
                        Rate Mentor
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Rating Form */}
                {isRatingOpen && (
                  <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Rate your session with {b.mentor_name}
                    </p>
                    <div className="mt-2.5 flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatingStars(star)}
                          aria-label={`Rate ${star} stars`}
                          className="rounded-md p-1 transition-transform hover:scale-105"
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= ratingStars
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="ml-2 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {ratingStars} / 5
                      </span>
                    </div>

                    <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                      <input
                        type="text"
                        value={ratingComment}
                        onChange={(e) => setRatingComment(e.target.value)}
                        placeholder="Optional feedback on mentoring clarity..."
                        maxLength={500}
                        className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={ratingSubmitting}
                          onClick={() => handleSubmitRating(b.id)}
                          className="whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {ratingSubmitting ? 'Submitting...' : 'Submit Rating'}
                        </button>
                        <button
                          type="button"
                          disabled={ratingSubmitting}
                          onClick={() => setRatingTargetId(null)}
                          className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={cancelTarget !== null}
        title="Cancel Booked Session?"
        description={
          cancelTarget
            ? `Cancelling '${cancelTarget.skill_title}' on ${formatISTDate(
                cancelTarget.start_time
              )} at ${formatISTTime(
                cancelTarget.start_time
              )} IST will free the time slot and refund ${
                cancelTarget.estimated_refund
              } of ${cancelTarget.credits_cost} credits to your wallet.`
            : ''
        }
        confirmLabel="Confirm Cancellation"
        tone="danger"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
