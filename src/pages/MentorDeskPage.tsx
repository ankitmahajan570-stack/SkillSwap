import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  GraduationCap,
  MessageSquare,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type {
  Booking,
  CategoryInfo,
  LeaderboardEntry,
  Member,
  Offer,
  PageView,
  UnreadMessagesSummary,
  WalletSummary,
} from '../types';
import {
  formatISTDate,
  formatISTDateTime,
  formatISTTime,
  getShortBookingId,
  toISTIsoFromLocalInputs,
} from '../utils/formatters';

interface MentorDeskPageProps {
  currentMember: Member | null;
  categories: CategoryInfo[];
  mentorOffers: Offer[];
  mentorBookings: Booking[];
  unreadMessages: UnreadMessagesSummary | null;
  wallet?: WalletSummary | null;
  mentorStats?: LeaderboardEntry | null;
  onCreateOffer: (payload: {
    mentor_id: string;
    title: string;
    category: string;
    description: string;
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    duration_minutes: 30 | 60;
    credit_cost: number;
    slot_start_times: string[];
    learning_outcomes?: string[];
  }) => Promise<void>;
  onUpdateOffer: (
    offerId: string,
    payload: {
      title: string;
      category: string;
      description: string;
      level: 'Beginner' | 'Intermediate' | 'Advanced';
      credit_cost: number;
    }
  ) => Promise<void>;
  onDeleteOffer: (offerId: string) => Promise<void>;
  onAddOfferSlots: (offerId: string, slotStartTimes: string[]) => Promise<void>;
  onDeleteOfferSlot: (offerId: string, slotId: string) => Promise<void>;
  onCompleteBooking: (bookingId: string) => Promise<void>;
  onOpenChat: (booking: Booking) => void;
  onNavigate?: (page: PageView) => void;
  onSelectMentor?: (mentorId: string) => void;
  onOpenAuth?: (tab: 'login' | 'register') => void;
}

type MentorBookingFilter = 'ALL' | 'BOOKED' | 'COMPLETED' | 'CANCELLED';

function slotsOverlap(aStartMs: number, bStartMs: number, durationMin: number): boolean {
  const durMs = durationMin * 60 * 1000;
  return aStartMs < bStartMs + durMs && bStartMs < aStartMs + durMs;
}

function getDefaultDateInput(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
    tomorrow
  );
}

export function MentorDeskPage({
  currentMember,
  categories,
  mentorOffers,
  mentorBookings,
  unreadMessages,
  wallet,
  mentorStats,
  onCreateOffer,
  onUpdateOffer,
  onDeleteOffer,
  onAddOfferSlots,
  onDeleteOfferSlot,
  onCompleteBooking,
  onOpenChat,
  onNavigate,
  onSelectMentor,
  onOpenAuth,
}: MentorDeskPageProps) {
  const categoryOptions =
    categories.length > 0
      ? categories.map((c) => c.name)
      : ['Programming & Development', 'Web Development', 'UI/UX Design'];

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [outcomesText, setOutcomesText] = useState('');
  const [category, setCategory] = useState('Programming & Development');
  const [level, setLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [durationMinutes, setDurationMinutes] = useState<30 | 60>(60);
  const [creditCost, setCreditCost] = useState<number>(3);

  const [slotDate, setSlotDate] = useState<string>(getDefaultDateInput);
  const [slotTime, setSlotTime] = useState<string>('17:00');
  const [slotList, setSlotList] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [completeTarget, setCompleteTarget] = useState<Booking | null>(null);
  const [completing, setCompleting] = useState(false);

  // Offer & slot management state
  const [managingSlotsOfferId, setManagingSlotsOfferId] = useState<string | null>(null);
  const [newSlotDate, setNewSlotDate] = useState<string>(getDefaultDateInput);
  const [newSlotTime, setNewSlotTime] = useState<string>('18:00');
  const [slotActionBusy, setSlotActionBusy] = useState<boolean>(false);
  const [slotManageError, setSlotManageError] = useState<string | null>(null);

  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('Programming & Development');
  const [editLevel, setEditLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [editCreditCost, setEditCreditCost] = useState<number>(3);
  const [editDescription, setEditDescription] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteOfferTarget, setDeleteOfferTarget] = useState<Offer | null>(null);
  const [deletingOffer, setDeletingOffer] = useState(false);
  const [bookingStatusFilter, setBookingStatusFilter] =
    useState<MentorBookingFilter>('ALL');

  const currentMemberId = currentMember?.id ?? null;

  useEffect(() => {
    setEditingOfferId(null);
    setManagingSlotsOfferId(null);
    setFormError(null);
    setEditError(null);
    setSlotManageError(null);
    setCompleteTarget(null);
    setDeleteOfferTarget(null);
    setBookingStatusFilter('ALL');
  }, [currentMemberId]);

  const handleAddSlot = () => {
    setFormError(null);
    if (!slotDate || !slotTime) {
      setFormError('Please select both a date and start time for the slot.');
      return;
    }
    const iso = toISTIsoFromLocalInputs(slotDate, slotTime);
    const startMs = new Date(iso).getTime();
    if (startMs <= Date.now()) {
      setFormError('Time slot must be in the future (Asia/Kolkata).');
      return;
    }
    if (slotList.includes(iso)) {
      setFormError('This time slot is already added.');
      return;
    }
    if (slotList.some((existing) => slotsOverlap(new Date(existing).getTime(), startMs, durationMinutes))) {
      setFormError(`Time slot overlaps an existing ${durationMinutes}-minute slot.`);
      return;
    }
    setSlotList([...slotList, iso]);
  };

  const handleRemoveSlot = (iso: string) => {
    setSlotList(slotList.filter((s) => s !== iso));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!currentMember) {
      setFormError('Please sign in to publish a skill offer.');
      return;
    }

    if (!title.trim()) {
      setFormError('Skill title cannot be empty.');
      return;
    }
    if (!description.trim()) {
      setFormError('Description cannot be empty.');
      return;
    }
    if (slotList.length === 0) {
      setFormError('Please add at least one valid future time slot.');
      return;
    }
    for (let i = 0; i < slotList.length; i++) {
      for (let j = i + 1; j < slotList.length; j++) {
        if (
          slotsOverlap(
            new Date(slotList[i]).getTime(),
            new Date(slotList[j]).getTime(),
            durationMinutes
          )
        ) {
          setFormError(
            `Two slots overlap for a ${durationMinutes}-minute session. Adjust your slot times before publishing.`
          );
          return;
        }
      }
    }

    const learning_outcomes = outcomesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      await onCreateOffer({
        mentor_id: currentMember.id,
        title: title.trim(),
        category,
        description: description.trim(),
        level,
        duration_minutes: durationMinutes,
        credit_cost: creditCost,
        slot_start_times: slotList,
        learning_outcomes,
      });
      setTitle('');
      setDescription('');
      setOutcomesText('');
      setSlotList([]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create offer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmComplete = async () => {
    if (!completeTarget) return;
    setCompleting(true);
    try {
      await onCompleteBooking(completeTarget.id);
    } finally {
      setCompleting(false);
      setCompleteTarget(null);
    }
  };

  const openEditOffer = (offer: Offer) => {
    setManagingSlotsOfferId(null);
    setEditError(null);
    setEditingOfferId(offer.id);
    setEditTitle(offer.title);
    setEditCategory(offer.category);
    setEditLevel(offer.level);
    setEditCreditCost(offer.credit_cost);
    setEditDescription(offer.description);
  };

  const handleSaveOfferEdit = async (e: FormEvent, offerId: string) => {
    e.preventDefault();
    setEditError(null);
    if (!editTitle.trim() || !editDescription.trim()) {
      setEditError('Title and description cannot be empty.');
      return;
    }
    setEditSubmitting(true);
    try {
      await onUpdateOffer(offerId, {
        title: editTitle.trim(),
        category: editCategory,
        level: editLevel,
        credit_cost: editCreditCost,
        description: editDescription.trim(),
      });
      setEditingOfferId(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update offer.');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleAddExistingOfferSlot = async (offer: Offer) => {
    setSlotManageError(null);
    if (!newSlotDate || !newSlotTime) {
      setSlotManageError('Select both date and start time.');
      return;
    }
    const iso = toISTIsoFromLocalInputs(newSlotDate, newSlotTime);
    const startMs = new Date(iso).getTime();
    if (startMs <= Date.now()) {
      setSlotManageError('New slot must be in the future (Asia/Kolkata).');
      return;
    }
    const overlapsExisting = offer.available_slots.some((slot) =>
      slotsOverlap(new Date(slot.start_time).getTime(), startMs, offer.duration_minutes)
    );
    if (overlapsExisting) {
      setSlotManageError(
        `This time overlaps an existing ${offer.duration_minutes}-minute slot on '${offer.title}'.`
      );
      return;
    }
    setSlotActionBusy(true);
    try {
      await onAddOfferSlots(offer.id, [iso]);
    } catch (err) {
      setSlotManageError(err instanceof Error ? err.message : 'Failed to add slot.');
    } finally {
      setSlotActionBusy(false);
    }
  };

  const handleRemoveExistingOfferSlot = async (offerId: string, slotId: string) => {
    setSlotManageError(null);
    setSlotActionBusy(true);
    try {
      await onDeleteOfferSlot(offerId, slotId);
    } catch (err) {
      setSlotManageError(err instanceof Error ? err.message : 'Could not delete slot.');
    } finally {
      setSlotActionBusy(false);
    }
  };

  const handleConfirmDeleteOffer = async () => {
    if (!deleteOfferTarget) return;
    setDeletingOffer(true);
    try {
      await onDeleteOffer(deleteOfferTarget.id);
    } finally {
      setDeletingOffer(false);
      setDeleteOfferTarget(null);
    }
  };

  if (!currentMember) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <GraduationCap className="mx-auto h-9 w-9 text-blue-600 dark:text-blue-400" />
        <h2 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
          Sign In to Open Your Mentor Desk
        </h2>
        <p className="mx-auto mt-1 max-w-lg text-sm text-slate-600 dark:text-slate-400">
          Log in to publish skill offers with future IST slots, manage incoming learner bookings, and mark completed sessions to earn credits.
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
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('marketplace')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Browse Marketplace
            </button>
          )}
        </div>
      </div>
    );
  }

  const upcomingCount = mentorBookings.filter((b) => b.status === 'BOOKED').length;
  const completedCount = mentorBookings.filter((b) => b.status === 'COMPLETED').length;
  const totalEarnedCredits =
    wallet?.total_earned ??
    mentorBookings
      .filter((b) => b.status === 'COMPLETED')
      .reduce((acc, b) => acc + b.credits_cost, 0);

  const totalOfferReviews =
    mentorStats?.total_ratings ??
    mentorOffers.reduce((sum, o) => sum + o.rating_count, 0);
  const weightedRating =
    mentorStats && mentorStats.total_ratings > 0
      ? mentorStats.average_rating
      : totalOfferReviews > 0
        ? mentorOffers.reduce((sum, o) => sum + o.average_rating * o.rating_count, 0) /
          totalOfferReviews
        : 0;

  const filteredMentorBookings =
    bookingStatusFilter === 'ALL'
      ? mentorBookings
      : mentorBookings.filter((b) => b.status === bookingStatusFilter);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Mentor Desk
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Publish skill offers across 20 categories with future IST time slots, message booked learners, and mark completed sessions to earn credits.
          </p>
        </div>
        {onSelectMentor && (
          <button
            type="button"
            onClick={() => onSelectMentor(currentMember.id)}
            className="inline-flex items-center gap-1.5 self-start whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>View Public Mentor Profile</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Mentor KPI Summary Strip */}
      <section
        aria-label="Mentor desk metrics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Credits Earned</span>
            <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            +{totalEarnedCredits} cr
          </p>
          {onNavigate ? (
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              <span>Inspect wallet ledger</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Verified wallet earnings
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Mentor Rating</span>
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {totalOfferReviews > 0 ? `${weightedRating.toFixed(1)} / 5` : 'New'}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Across {totalOfferReviews} learner {totalOfferReviews === 1 ? 'review' : 'reviews'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Upcoming Bookings</span>
            <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {upcomingCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Confirmed instant-book slots
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Completed Sessions</span>
            <CheckCircle2 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {completedCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {mentorOffers.length} active {mentorOffers.length === 1 ? 'offer' : 'offers'}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Create New Skill Offer Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Create New Skill Offer
          </h3>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
              >
                {formError}
              </div>
            )}

            <div>
              <label
                htmlFor="offer-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Skill Title
              </label>
              <input
                id="offer-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., FastAPI & SQLite Mastery"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="offer-description"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Session Description
              </label>
              <textarea
                id="offer-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Outline what learners will build or practice during this session..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="offer-outcomes"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Learning Outcomes (optional, one per line)
              </label>
              <textarea
                id="offer-outcomes"
                rows={2}
                value={outcomesText}
                onChange={(e) => setOutcomesText(e.target.value)}
                placeholder="Build a working REST endpoint&#10;Write pytest unit tests"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="offer-category"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Category
                </label>
                <select
                  id="offer-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="offer-level"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Level
                </label>
                <select
                  id="offer-level"
                  value={level}
                  onChange={(e) =>
                    setLevel(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="offer-duration"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Duration
                </label>
                <select
                  id="offer-duration"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) as 30 | 60)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="offer-cost"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Credit Cost (1–5)
                </label>
                <select
                  id="offer-cost"
                  value={creditCost}
                  onChange={(e) => setCreditCost(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {[1, 2, 3, 4, 5].map((c) => (
                    <option key={c} value={c}>
                      {c} {c === 1 ? 'credit' : 'credits'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Time Slots Builder */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Available Future Time Slots (Asia/Kolkata)
              </label>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  aria-label="Slot date"
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <input
                  type="time"
                  value={slotTime}
                  onChange={(e) => setSlotTime(e.target.value)}
                  aria-label="Slot start time"
                  className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Slot</span>
                </button>
              </div>

              {slotList.length > 0 && (
                <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                  {slotList.map((iso) => (
                    <li
                      key={iso}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {formatISTDateTime(iso)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(iso)}
                        aria-label="Remove slot"
                        className="rounded p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Publishing Offer...' : 'Publish Skill Offer'}
            </button>
          </form>
        </section>

        {/* Right: Incoming Mentor Bookings & Created Offers */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Bookings on Your Offers ({filteredMentorBookings.length})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Slots confirm automatically on booking; learners may cancel before start.
                </p>
              </div>
              <div className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(['ALL', 'BOOKED', 'COMPLETED', 'CANCELLED'] as MentorBookingFilter[]).map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setBookingStatusFilter(tab)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        bookingStatusFilter === tab
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab === 'ALL' ? 'All' : tab}
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredMentorBookings.length === 0 ? (
              <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                {mentorBookings.length === 0
                  ? 'No learners have booked your skill offers yet.'
                  : `No ${bookingStatusFilter.toLowerCase()} bookings found.`}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                {filteredMentorBookings.map((b) => {
                  const unread = unreadMessages?.unread_by_booking[b.id] || 0;
                  return (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={b.learner_avatar_url}
                          alt={b.learner_name}
                          referrerPolicy="no-referrer"
                          className="mt-0.5 h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover object-top dark:border-slate-700"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums">
                              #{getShortBookingId(b.id)}
                            </span>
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
                          <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                            {b.skill_title} — Learner: {b.learner_name}
                          </p>
                          {b.learner_department && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {b.learner_department} · {b.learner_year}
                            </p>
                          )}
                          <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {formatISTDate(b.start_time)} · {formatISTTime(b.start_time)} –{' '}
                            {formatISTTime(b.end_time)} IST · +{b.credits_cost} cr on completion
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenChat(b)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>Message</span>
                          {unread > 0 && (
                            <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 font-mono text-[10px] font-bold text-white">
                              {unread}
                            </span>
                          )}
                        </button>

                        {b.status === 'BOOKED' && (
                          <button
                            type="button"
                            disabled={!b.can_complete}
                            onClick={() => setCompleteTarget(b)}
                            title={
                              b.can_complete
                                ? 'Mark session completed and receive credits'
                                : 'Completion is allowed only after the scheduled session start time'
                            }
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                              b.can_complete
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500'
                            }`}
                          >
                            {b.can_complete ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Mark Completed</span>
                              </>
                            ) : (
                              <>
                                <Clock className="h-3.5 w-3.5" />
                                <span>Starts Later (IST)</span>
                              </>
                            )}
                          </button>
                        )}
                        {b.status === 'COMPLETED' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Earned {b.credits_cost} cr</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Mentor's Created Offers with Slot & Offer Management */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Your Published Offers ({mentorOffers.length})
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Manage IST slots, edit details, or delete unused offers
              </span>
            </div>

            {mentorOffers.length === 0 ? (
              <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                You haven&apos;t published any skill offers yet. Create one using the form.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                {mentorOffers.map((offer) => {
                  const isManagingSlots = managingSlotsOfferId === offer.id;
                  const isEditing = editingOfferId === offer.id;

                  return (
                    <div key={offer.id} className="py-4">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {offer.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {offer.category} · {offer.level} ·{' '}
                            <span className="font-mono tabular-nums">
                              {offer.duration_minutes}m · {offer.credit_cost} cr ·{' '}
                              {offer.open_slots_count}/{offer.available_slots.length} slots open
                            </span>
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOfferId(null);
                              setSlotManageError(null);
                              setManagingSlotsOfferId(isManagingSlots ? null : offer.id);
                            }}
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              isManagingSlots
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            <span>{isManagingSlots ? 'Hide Slots' : 'Manage Slots'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingOfferId(null) : openEditOffer(offer)
                            }
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              isEditing
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{isEditing ? 'Cancel Edit' : 'Edit'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteOfferTarget(offer)}
                            aria-label={`Delete ${offer.title}`}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>

                      {/* Inline Edit Form */}
                      {isEditing && (
                        <form
                          onSubmit={(e) => handleSaveOfferEdit(e, offer.id)}
                          className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50"
                        >
                          {editError && (
                            <p className="text-xs font-medium text-red-600 dark:text-red-400">
                              {editError}
                            </p>
                          )}
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                Title
                              </label>
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                Category
                              </label>
                              <select
                                value={editCategory}
                                onChange={(e) => setEditCategory(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {categoryOptions.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                Level
                              </label>
                              <select
                                value={editLevel}
                                onChange={(e) =>
                                  setEditLevel(
                                    e.target.value as 'Beginner' | 'Intermediate' | 'Advanced'
                                  )
                                }
                                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                <option value="Beginner">Beginner</option>
                                <option value="Intermediate">Intermediate</option>
                                <option value="Advanced">Advanced</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                Credit Cost (1–5)
                              </label>
                              <select
                                value={editCreditCost}
                                onChange={(e) => setEditCreditCost(Number(e.target.value))}
                                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {[1, 2, 3, 4, 5].map((c) => (
                                  <option key={c} value={c}>
                                    {c} {c === 1 ? 'credit' : 'credits'}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                              Description
                            </label>
                            <textarea
                              rows={2}
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingOfferId(null)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={editSubmitting}
                              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                              {editSubmitting ? 'Saving...' : 'Save Changes'}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Inline Slot Manager */}
                      {isManagingSlots && (
                        <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                              Time Slots for {offer.title} ({offer.duration_minutes}m)
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              Booked slots are locked to protect learner reservations
                            </span>
                          </div>

                          {slotManageError && (
                            <p className="text-xs font-medium text-red-600 dark:text-red-400">
                              {slotManageError}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="date"
                              value={newSlotDate}
                              onChange={(e) => setNewSlotDate(e.target.value)}
                              aria-label="New slot date"
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            />
                            <input
                              type="time"
                              value={newSlotTime}
                              onChange={(e) => setNewSlotTime(e.target.value)}
                              aria-label="New slot start time"
                              className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            />
                            <button
                              type="button"
                              disabled={slotActionBusy}
                              onClick={() => handleAddExistingOfferSlot(offer)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add Slot</span>
                            </button>
                          </div>

                          {offer.available_slots.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              No slots scheduled yet. Add a future IST slot above.
                            </p>
                          ) : (
                            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
                              {offer.available_slots.map((slot) => (
                                <li
                                  key={slot.id}
                                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                      {formatISTDate(slot.start_time)} ·{' '}
                                      {formatISTTime(slot.start_time)} – {formatISTTime(slot.end_time)}{' '}
                                      IST
                                    </span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2">
                                    <span
                                      className={`font-mono text-[11px] font-semibold ${
                                        slot.is_booked
                                          ? 'text-blue-600 dark:text-blue-400'
                                          : slot.is_past
                                            ? 'text-slate-400'
                                            : 'text-emerald-600 dark:text-emerald-400'
                                      }`}
                                    >
                                      {slot.is_booked
                                        ? 'Booked'
                                        : slot.is_past
                                          ? 'Past'
                                          : 'Open'}
                                    </span>
                                    {!slot.is_booked && (
                                      <button
                                        type="button"
                                        disabled={slotActionBusy}
                                        onClick={() =>
                                          handleRemoveExistingOfferSlot(offer.id, slot.id)
                                        }
                                        aria-label="Delete slot"
                                        className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={completeTarget !== null}
        title="Mark Session as Completed?"
        description={
          completeTarget
            ? `Confirming completion for '${completeTarget.skill_title}' with ${completeTarget.learner_name} will transfer ${completeTarget.credits_cost} credits into your wallet ledger.`
            : ''
        }
        confirmLabel="Mark Completed"
        tone="primary"
        loading={completing}
        onConfirm={handleConfirmComplete}
        onCancel={() => setCompleteTarget(null)}
      />

      <ConfirmDialog
        open={deleteOfferTarget !== null}
        title="Delete Skill Offer?"
        description={
          deleteOfferTarget
            ? `Delete '${deleteOfferTarget.title}' and its open slots? Offers that already have booking history cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Offer"
        tone="danger"
        loading={deletingOffer}
        onConfirm={handleConfirmDeleteOffer}
        onCancel={() => setDeleteOfferTarget(null)}
      />
    </div>
  );
}
