import { CheckCircle2, Coins, ShieldCheck, Timer } from 'lucide-react';
import { COLLEGE_ROLL_NUMBER, type PageView } from '../types';

interface AboutPageProps {
  onNavigate: (page: PageView) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <p className="font-mono text-xs font-semibold text-violet-600 dark:text-violet-400">
          Developed by Student · College Roll No: {COLLEGE_ROLL_NUMBER}
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          How SkillSwap Works
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
          SkillSwap is a peer-to-peer campus skill exchange platform where students teach
          skills to peers and earn time credits instead of money. Every booking, refund,
          completion transfer, and rating is validated on the Python FastAPI backend and
          persisted in SQLite using Asia/Kolkata (IST) timestamps.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-blue-500" />
            <span>Five Mandatory Booking Validations</span>
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            <li>1. Rejects booking if learner wallet balance is below credit cost.</li>
            <li>2. Rejects booking if the slot is already occupied or in the past.</li>
            <li>3. Caps each learner at a maximum of 3 active BOOKED sessions.</li>
            <li>4. Rejects booking if time window overlaps an existing BOOKED session.</li>
            <li>5. Prevents mentors from booking their own published offers.</li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
            <Timer className="h-4 w-4 text-amber-500" />
            <span>Cancellation &amp; Completion Rules</span>
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            <li>• Cancel ≥ 2 hours before start: 100% credit refund &amp; slot freed.</li>
            <li>• Cancel &lt; 2 hours before start: 50% floor-divided refund (e.g. 3 → 1, 5 → 2).</li>
            <li>• Mentors can mark a BOOKED session COMPLETED only after start time.</li>
            <li>• Mentor receives EARNING credits only upon completion (never at booking).</li>
            <li>• Completed sessions can be rated once (1–5 stars), updating marketplace averages.</li>
          </ul>
        </section>
      </div>

      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Ready to try booking or mentoring?
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between demo members at the top right to test learner and mentor flows.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Explore Marketplace
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wallet')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Coins className="h-3.5 w-3.5" />
            <span>Open Wallet</span>
          </button>
        </div>
      </section>
    </div>
  );
}
