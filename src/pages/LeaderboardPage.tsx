import { Award, BookOpen, GraduationCap, Star, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { LeaderboardEntry, LearnerLeaderboardEntry } from '../types';

interface LeaderboardPageProps {
  entries: LeaderboardEntry[];
  learnerEntries: LearnerLeaderboardEntry[];
  loading: boolean;
  currentMemberId?: string;
  onSelectMentor: (mentorId: string) => void;
}

export function LeaderboardPage({
  entries,
  learnerEntries,
  loading,
  currentMemberId,
  onSelectMentor,
}: LeaderboardPageProps) {
  const [tab, setTab] = useState<'mentors' | 'learners'>('mentors');

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Community Leaderboards
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live Top Mentors &amp; Top Learners ranked from verified SQLite completions, ratings, and credits.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('mentors')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'mentors'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Top Mentors</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('learners')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'learners'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Top Learners</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      ) : tab === 'mentors' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-6 py-3.5">Rank</th>
                  <th className="px-4 py-3.5">Mentor</th>
                  <th className="px-4 py-3.5 text-right">Completed Sessions</th>
                  <th className="px-4 py-3.5 text-right">Credits Earned</th>
                  <th className="px-4 py-3.5 text-right">Active Offers</th>
                  <th className="px-6 py-3.5 text-right">Avg Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {entries.map((entry) => {
                  const isCurrent = entry.member_id === currentMemberId;
                  return (
                    <tr
                      key={entry.member_id}
                      className={
                        isCurrent
                          ? 'bg-blue-50/60 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {entry.rank === 1 ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-500">
                            <Trophy className="h-4 w-4" />
                            #{entry.rank}
                          </span>
                        ) : (
                          <span>#{entry.rank}</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => onSelectMentor(entry.member_id)}
                          className="flex items-center gap-3 text-left hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          <img
                            src={entry.avatar_url}
                            alt={entry.member_name}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded-full border border-slate-200 object-cover object-top dark:border-slate-700"
                          />
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {entry.member_name}
                              {isCurrent && (
                                <span className="ml-2 text-xs font-medium text-blue-600 dark:text-blue-400">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {entry.department} · {entry.year_of_study}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        <span className="inline-flex items-center gap-1">
                          <Award className="h-3.5 w-3.5 text-emerald-500" />
                          {entry.completed_sessions_taught}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        +{entry.credits_earned} cr
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {entry.offers_count}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                          {entry.total_ratings > 0
                            ? `${entry.average_rating.toFixed(1)} (${entry.total_ratings})`
                            : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-6 py-3.5">Rank</th>
                  <th className="px-4 py-3.5">Learner</th>
                  <th className="px-4 py-3.5 text-right">Completed Sessions</th>
                  <th className="px-4 py-3.5 text-right">Unique Skills Learned</th>
                  <th className="px-6 py-3.5 text-right">Credits Invested</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {learnerEntries.map((entry) => {
                  const isCurrent = entry.member_id === currentMemberId;
                  return (
                    <tr
                      key={entry.member_id}
                      className={
                        isCurrent
                          ? 'bg-blue-50/60 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {entry.rank === 1 ? (
                          <span className="inline-flex items-center gap-1.5 text-cyan-500">
                            <Trophy className="h-4 w-4" />
                            #{entry.rank}
                          </span>
                        ) : (
                          <span>#{entry.rank}</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={entry.avatar_url}
                            alt={entry.member_name}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded-full border border-slate-200 object-cover object-top dark:border-slate-700"
                          />
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {entry.member_name}
                              {isCurrent && (
                                <span className="ml-2 text-xs font-medium text-blue-600 dark:text-blue-400">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {entry.department} · {entry.year_of_study}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {entry.completed_sessions_learned}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
                        {entry.unique_skills_learned}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        {entry.credits_spent} cr
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
