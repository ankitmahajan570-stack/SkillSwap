import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Star,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ImageWithFallback } from '../components/ImageWithFallback';
import type { Member, Offer, OfferReviewsSummary } from '../types';
import { formatISTDate, formatISTTime } from '../utils/formatters';

interface OfferDetailsPageProps {
  offer: Offer | null;
  offerLoadError?: string | null;
  reviewsSummary: OfferReviewsSummary | null;
  similarOffers: Offer[];
  currentMember: Member | null;
  bookingSubmitting: boolean;
  onBack: () => void;
  onBookSlot: (offerId: string, slotId: string) => void;
  onSelectOffer: (offerId: string) => void;
  onSelectMentor: (mentorId: string) => void;
}

export function OfferDetailsPage({
  offer,
  offerLoadError,
  reviewsSummary,
  similarOffers,
  currentMember,
  bookingSubmitting,
  onBack,
  onBookSlot,
  onSelectOffer,
  onSelectMentor,
}: OfferDetailsPageProps) {
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');

  useEffect(() => {
    setSelectedSlotId('');
  }, [offer?.id]);

  if (!offer) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {offerLoadError || 'Loading offer details...'}
          </p>
        </div>
      </div>
    );
  }

  const isOwnOffer = currentMember?.id === offer.mentor_id;
  const hasInsufficientCredits =
    currentMember !== null && currentMember.wallet_balance < offer.credit_cost;
  const availableSlots = offer.available_slots.filter((s) => s.is_available);
  const reviews = reviewsSummary?.reviews || [];
  const totalReviews = reviewsSummary?.total_reviews ?? offer.rating_count;

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Cover Image, Offer Info, Outcomes, Mentor & Reviews */}
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
              <ImageWithFallback
                src={offer.image_url}
                alt={`${offer.title} session preview`}
                fallbackLabel={offer.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                  <span>{offer.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{offer.level}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{offer.duration_minutes} minutes</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-300">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {offer.rating_count > 0
                      ? `${offer.average_rating.toFixed(1)} (${offer.rating_count} reviews)`
                      : 'New Offer'}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {offer.title}
                </h2>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
                {offer.description}
              </p>

              {/* Learning Outcomes */}
              {offer.learning_outcomes && offer.learning_outcomes.length > 0 && (
                <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    What You Will Learn
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {offer.learning_outcomes.map((outcome) => (
                      <li
                        key={outcome}
                        className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{outcome}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Clickable Mentor Card */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800">
                <div className="flex items-center gap-3.5">
                  <img
                    src={offer.mentor_avatar_url}
                    alt={offer.mentor_name}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-full border border-slate-200 object-cover object-top dark:border-slate-700"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Mentored by {offer.mentor_name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {offer.mentor_department} · {offer.mentor_experience_level}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectMentor(offer.mentor_id)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <span>View Mentor Profile</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Ratings Distribution & Learner Reviews */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Ratings &amp; Learner Reviews ({totalReviews})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Verified 1–5 star ratings submitted after completed sessions
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                <span className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {totalReviews > 0 ? offer.average_rating.toFixed(1) : '—'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">/ 5.0</span>
              </div>
            </div>

            {reviewsSummary && totalReviews > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                {reviewsSummary.distribution.map((bucket) => {
                  const pct =
                    totalReviews > 0 ? Math.round((bucket.count / totalReviews) * 100) : 0;
                  return (
                    <div key={bucket.stars} className="flex items-center gap-3 text-xs">
                      <span className="w-10 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {bucket.stars} ★
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {bucket.count}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {reviews.length === 0 ? (
              <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                No completed session reviews yet. Learners can rate after a session is completed.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                {reviews.map((r) => (
                  <div key={r.id} className="py-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {r.learner_name || 'Student'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {r.stars}/5
                      </span>
                    </div>
                    {r.comment && (
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                        {r.comment}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatISTDate(r.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Slot Selection & Booking Panel */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Session Fee
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  <Coins className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  {offer.credit_cost} {offer.credit_cost === 1 ? 'credit' : 'credits'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Your Balance
                </p>
                <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  {currentMember?.wallet_balance ?? 0} cr
                </p>
              </div>
            </div>

            {isOwnOffer && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>You cannot book your own skill offer. Switch members to book as a learner.</span>
              </div>
            )}

            {!isOwnOffer && hasInsufficientCredits && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Insufficient credits. This session costs {offer.credit_cost} credits, and your wallet has {currentMember?.wallet_balance} credits.
                </span>
              </div>
            )}

            <div className="mt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Select an Available Time Slot (IST)
                </h3>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {availableSlots.length} open
                </span>
              </div>

              {offer.available_slots.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                  No time slots have been published for this offer yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {offer.available_slots.map((slot) => {
                    const isSelected = selectedSlotId === slot.id;
                    const disabled = !slot.is_available;

                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedSlotId(slot.id)}
                        className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                          disabled
                            ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500'
                            : isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-100'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Calendar className="h-4 w-4 shrink-0 opacity-70" />
                          <div>
                            <p className="font-medium">{formatISTDate(slot.start_time)}</p>
                            <p className="flex items-center gap-1 font-mono text-xs tabular-nums opacity-80">
                              <Clock className="h-3 w-3" />
                              {formatISTTime(slot.start_time)} – {formatISTTime(slot.end_time)}
                            </p>
                          </div>
                        </div>

                        <span className="font-mono text-xs font-medium">
                          {slot.is_booked
                            ? 'Booked'
                            : slot.is_past
                              ? 'Past'
                              : isSelected
                                ? 'Selected'
                                : 'Open'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={
                  bookingSubmitting ||
                  !selectedSlotId ||
                  isOwnOffer ||
                  offer.is_fully_booked
                }
                onClick={() => onBookSlot(offer.id, selectedSlotId)}
                className="w-full whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
              >
                {bookingSubmitting
                  ? 'Confirming Booking...'
                  : offer.is_fully_booked
                    ? 'Fully Booked'
                    : selectedSlotId
                      ? `Confirm & Pay ${offer.credit_cost} Credits`
                      : 'Select a Time Slot Above'}
              </button>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Credits are debited immediately on confirmation and transferred to the mentor only after session completion.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Similar Skills Section */}
      {similarOffers.length > 0 && (
        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Similar Skills You Might Enjoy
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similarOffers.map((sim) => (
              <article
                key={sim.id}
                className="group overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-900">
                  <ImageWithFallback
                    src={sim.image_url}
                    alt={sim.title}
                    fallbackLabel={sim.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
                  <span className="absolute bottom-2.5 left-3 font-mono text-xs font-semibold tabular-nums text-white">
                    {sim.credit_cost} cr · {sim.duration_minutes}m
                  </span>
                </div>
                <div className="p-4">
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {sim.category}
                  </p>
                  <h4 className="mt-0.5 truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                    {sim.title}
                  </h4>
                  <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">
                    by {sim.mentor_name}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectOffer(sim.id)}
                    className="mt-3 w-full rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Inspect Skill
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
