import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  Check,
  Coins,
  Edit3,
  GraduationCap,
  LogIn,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { getSkillIcon } from '../components/ImageWithFallback';
import type {
  AchievementItem,
  AppNotification,
  AuthMember,
  Booking,
  Member,
  Offer,
  PageView,
  WalletSummary,
} from '../types';
import { formatISTDateTime } from '../utils/formatters';

interface ProfilePageProps {
  member: Member | null;
  authMember: AuthMember | null;
  wallet: WalletSummary | null;
  offers: Offer[];
  bookings: Booking[];
  notifications: AppNotification[];
  achievements: AchievementItem[];
  memberInterests: string[];
  onNavigate: (page: PageView) => void;
  onSelectOffer: (offerId: string) => void;
  onMarkAllNotificationsRead: () => void;
  onUpdateProfile: (payload: {
    name: string;
    department: string;
    year_of_study: string;
    bio: string;
    teaching_experience: string;
  }) => Promise<void>;
  onOpenAuth: (tab: 'login' | 'register') => void;
}

export function ProfilePage({
  member,
  authMember,
  wallet,
  offers,
  bookings,
  notifications,
  achievements,
  memberInterests,
  onNavigate,
  onSelectOffer,
  onMarkAllNotificationsRead,
  onUpdateProfile,
  onOpenAuth,
}: ProfilePageProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [bio, setBio] = useState('');
  const [teachingExp, setTeachingExp] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (member) {
      setName(member.name);
      setDepartment(member.department);
      setYearOfStudy(member.year_of_study);
      setBio(member.bio);
      setTeachingExp(member.teaching_experience);
      setEditing(false);
    }
  }, [member]);

  if (!member || !authMember) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Sign in to view and manage your student profile
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Create an account for 10 free credits or sign in to view your wallet, badges, and notifications.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Register (+10 cr)
          </button>
        </div>
      </div>
    );
  }

  const memberOffers = offers.filter((o) => o.mentor_id === member.id);
  const unreadNotifs = notifications.filter((n) => !n.is_read).length;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateProfile({
        name: name.trim(),
        department: department.trim(),
        year_of_study: yearOfStudy.trim(),
        bio: bio.trim(),
        teaching_experience: teachingExp.trim(),
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Profile Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <img
              src={member.avatar_url}
              alt={member.name}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-full border border-slate-200 object-cover object-top dark:border-slate-700"
            />
            <div>
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                {member.teaching_experience} · {authMember.email || member.id}
              </p>
              <h2 className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-white">
                {member.name}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {member.department} · {member.year_of_study}
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {member.bio}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {editing ? <X className="h-4 w-4" /> : <Edit3 className="h-4 w-4" />}
              <span>{editing ? 'Cancel Edit' : 'Edit Profile'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Coins className="h-4 w-4 text-blue-500" />
              <span className="font-mono tabular-nums">{member.wallet_balance} cr</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('mentor-desk')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <GraduationCap className="h-4 w-4" />
              <span>Mentor Desk</span>
            </button>
          </div>
        </div>

        {editing && (
          <form
            onSubmit={handleSave}
            className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800"
          >
            <div>
              <label
                htmlFor="prof-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="prof-dept"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Department
              </label>
              <input
                id="prof-dept"
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="prof-year"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Year of Study
              </label>
              <input
                id="prof-year"
                type="text"
                required
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="prof-exp"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Teaching Headline
              </label>
              <input
                id="prof-exp"
                type="text"
                value={teachingExp}
                onChange={(e) => setTeachingExp(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="prof-bio"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Bio
              </label>
              <textarea
                id="prof-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Summary Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Starter Balance</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {member.starting_credits} cr
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Earned</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            +{wallet?.total_earned ?? 0} cr
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Skills Offered</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {memberOffers.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Bookings</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {bookings.length}
          </p>
        </div>
      </div>

      {/* Achievements & Saved Interests */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
            <Award className="h-4 w-4 text-amber-500" />
            <span>Earned &amp; In-Progress Badges</span>
          </h3>
          {memberInterests.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Interests: {memberInterests.join(', ')}
            </span>
          )}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {achievements.map((ach) => {
            const Icon = getSkillIcon(ach.icon);
            return (
              <div
                key={ach.id}
                className={`rounded-lg border p-3.5 ${
                  ach.unlocked
                    ? 'border-emerald-500/40 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-950/30'
                    : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      ach.unlocked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {ach.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ach.unlocked ? 'Unlocked' : `${ach.progress_percent}%`}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Taught Skills + Persistent Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
              <BookOpen className="h-4 w-4 text-blue-500" />
              <span>Skills Taught by {member.name}</span>
            </h3>
          </div>

          {memberOffers.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No skill offers created yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {memberOffers.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectOffer(o.id)}
                      className="truncate text-left text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                    >
                      {o.title}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {o.category} · {o.level} · {o.duration_minutes}m
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                    {o.credit_cost} cr
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
              <Bell className="h-4 w-4 text-violet-500" />
              <span>Notification History ({notifications.length})</span>
            </h3>
            {unreadNotifs > 0 && (
              <button
                type="button"
                onClick={onMarkAllNotificationsRead}
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <CalendarCheck className="mb-2 h-5 w-5 text-slate-400" />
              Persistent notifications for bookings, refunds, completions, ratings, and badges will appear here.
            </div>
          ) : (
            <div className="mt-4 max-h-80 divide-y divide-slate-100 overflow-y-auto border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {notifications.slice(0, 12).map((n) => (
                <div
                  key={n.id}
                  className={`py-3 ${!n.is_read ? 'bg-blue-50/40 px-2 dark:bg-blue-950/20' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </p>
                    {!n.is_read && (
                      <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {n.message}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                    {formatISTDateTime(n.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
