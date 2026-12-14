import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Download,
  RotateCcw,
} from 'lucide-react';
import type { WalletSummary } from '../types';
import { formatISTDateTime, getShortBookingId } from '../utils/formatters';

interface WalletPageProps {
  wallet: WalletSummary | null;
  loading: boolean;
  onOpenAuth?: (tab: 'login' | 'register') => void;
}

function escapeCsv(val: string | number): string {
  let s = String(val);
  if (typeof val === 'string' && /^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function WalletPage({ wallet, loading, onOpenAuth }: WalletPageProps) {
  const handleExportCsv = () => {
    if (!wallet) return;
    const headers = [
      'Transaction ID',
      'Member ID',
      'Type',
      'Amount (Credits)',
      'Booking ID',
      'Date & Time (IST)',
      'Description',
    ];
    const rows = wallet.transactions.map((tx) => [
      tx.id,
      tx.member_id,
      tx.transaction_type,
      tx.amount,
      tx.booking_id,
      formatISTDateTime(tx.created_at),
      tx.description,
    ]);
    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `skillswap_wallet_${wallet.member_name.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading && !wallet) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <Coins className="mx-auto h-8 w-8 text-blue-600 dark:text-blue-400" />
        <h2 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
          Sign In to View Your Credit Wallet
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Log in to access your real-time time-credit balance, immutable ledger, and CSV export.
        </p>
        {onOpenAuth && (
          <div className="mt-5 flex justify-center gap-3">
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
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Credit Wallet &amp; Ledger
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Individual time-credit balance and immutable transaction history for {wallet.member_name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <CheckCircle2
              className={`h-4 w-4 ${
                wallet.is_ledger_consistent
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            />
            <span className="font-mono tabular-nums">
              {wallet.starting_credits} + ({wallet.ledger_sum >= 0 ? `+${wallet.ledger_sum}` : wallet.ledger_sum}) ={' '}
              {wallet.current_balance} cr ({wallet.is_ledger_consistent ? 'Ledger Verified' : 'Mismatch'})
            </span>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={wallet.transactions.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Wallet Metric Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Current Balance</span>
            <Coins className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {wallet.current_balance} cr
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Started with {wallet.starting_credits} cr
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Earned</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            +{wallet.total_earned} cr
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            From completed mentoring
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Spent</span>
            <ArrowUpRight className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            -{wallet.total_spent} cr
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            On session bookings
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Refunds</span>
            <RotateCcw className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            +{wallet.total_refunds} cr
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            From eligible cancellations
          </p>
        </div>
      </div>

      {/* Transaction History Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Transaction History ({wallet.transactions.length})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Times shown in IST
          </span>
        </div>

        {wallet.transactions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No ledger entries recorded yet.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Book a session in the Marketplace or complete a mentoring session to record transactions.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-6 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Booking ID</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {wallet.transactions.map((tx) => {
                  const isPositive = tx.amount > 0;
                  const isZero = tx.amount === 0;
                  return (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {getShortBookingId(tx.id)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold">
                        <span
                          className={
                            tx.transaction_type === 'EARNING'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : tx.transaction_type === 'REFUND'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-700 dark:text-slate-300'
                          }
                        >
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-800 dark:text-slate-200">
                        {tx.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {getShortBookingId(tx.booking_id)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatISTDateTime(tx.created_at)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-6 py-3.5 text-right font-mono text-sm font-semibold tabular-nums ${
                          isPositive
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isZero
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isPositive ? `+${tx.amount}` : tx.amount} cr
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
