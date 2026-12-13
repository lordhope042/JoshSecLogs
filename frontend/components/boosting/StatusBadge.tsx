'use client';

import type { BoostingOrderStatus } from '@/types/boosting';

const STYLES: Record<BoostingOrderStatus, string> = {
  PENDING: 'border-slate-600/40 bg-slate-600/15 text-slate-600 dark:text-slate-300',
  IN_PROGRESS: 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  PROCESSING: 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  COMPLETED: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  PARTIAL: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  CANCELED: 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300',
  FAILED: 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300',
};

const LABELS: Record<BoostingOrderStatus, string> = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In progress',
  PROCESSING: 'Processing',
  COMPLETED: 'Completed',
  PARTIAL: 'Partial',
  CANCELED: 'Canceled',
  FAILED: 'Failed',
};

export default function StatusBadge({ status }: { status: BoostingOrderStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        STYLES[status] ?? STYLES.PENDING
      }`}
    >
      {LABELS[status] ?? status}
    </span>
  );
}
