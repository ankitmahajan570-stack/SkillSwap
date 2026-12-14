import { ArrowLeft, Award, BookOpen, Clock, Coins, GraduationCap, Star } from 'lucide-react';
import { getSkillIcon, ImageWithFallback } from '../components/ImageWithFallback';
import type { MentorProfileData } from '../types';
import { formatISTDate } from '../utils/formatters';

interface MentorProfilePageProps {
  profile: MentorProfileData | null;
  loading: boolean;
  onBack: () => void;
  onSelectOffer: (offerId: string) => void;
}

export function MentorProfilePage({
  profile,
  loading,
  onBack,
  onSelectOffer,
}: MentorProfilePageProps) {
  if (loading || !profile) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  const { member } = profile;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      {/* Mentor Hero Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <img
            src={member.avatar_url}
            alt={member.name}
            referrerPolicy="no-referrer"
            className="h-20 w-20 shrink-0 rounded-full border-2 border-blue-500/40 object-cover object-top"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {member.teaching_experience}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
              {member.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {member.department} · {member.year_of_study}
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {member.bio}
            </p>
          </div>
        </div>

        {/* 4 Mentor Metrics */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 lg:grid-cols-4 dark:border-slate-800">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Sessions Taught</p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              <GraduationCap className="h-4 w-4 text-emerald-500" />
              {profile.total_completed_sessions}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Average Rating</p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
              {profile.total_reviews > 0 ? profile.average_rating.toFixed(1) : 'New'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Reviews</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {profile.total_reviews}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Published Skills</p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              <BookOpen className="h-4 w-4 text-blue-500" />
              {profile.offers.length}
            </p>
          </div>
        </div>
      </section>

      {/* Earned Badges */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
          <Award className="h-4 w-4 text-violet-500" />
          <span>Mentor Achievements &amp; Badges</span>
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {profile.achievements.map((ach) => {
            const Icon = getSkillIcon(ach.icon);
            return (
              <div
                key={ach.id}
                className={`rounded-lg border p-3.5 ${
                  ach.unlocked
                    ? 'border-violet-500/40 bg-violet-50/70 dark:border-violet-500/40 dark:bg-violet-950/30'
                    : 'border-slate-200 bg-slate-50/70 opacity-65 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      ach.unlocked
                        ? 'bg-violet-600 text-white'
                        : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {ach.title}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {ach.unlocked ? 'Unlocked' : `${ach.progress_percent}% progress`}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mentor's Available Skill Offers */}
      <section className="space-y-4">
        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Skills Offered by {member.name} ({profile.offers.length})
        </h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {profile.offers.map((offer) => (
            <article
              key={offer.id}
              className="group overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-900">
                <ImageWithFallback
                  src={offer.image_url}
                  alt={offer.title}
                  fallbackLabel={offer.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between p-3.5 text-xs text-slate-200">
                  <span className="truncate">{offer.category}</span>
                  <span className="font-mono font-semibold tabular-nums text-amber-300">
                    {offer.rating_count > 0 ? `${offer.average_rating.toFixed(1)} ★` : 'New'}
                  </span>
                </div>
              </div>
              <div className="p-5">
                <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {offer.title}
                </h4>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                  {offer.description}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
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
                    className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Book / View →
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Recent Learner Reviews */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Recent Learner Feedback ({profile.recent_reviews.length})
        </h3>
        {profile.recent_reviews.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            No learner reviews have been submitted for {member.name} yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {profile.recent_reviews.map((rev) => (
              <div key={rev.id} className="py-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {rev.learner_name || 'Student'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-amber-500">
                    <Star className="h-3.5 w-3.5 fill-amber-400" />
                    {rev.stars}/5
                  </span>
                </div>
                {rev.comment && (
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {rev.comment}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-slate-400">
                  {formatISTDate(rev.created_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
