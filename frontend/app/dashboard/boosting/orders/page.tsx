'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import StatusBadge from '@/components/boosting/StatusBadge';
import { useBoostingOrders } from '@/hooks/useBoosting';
import type { BoostingOrder, BoostingOrderStatus } from '@/types/boosting';

const FILTERS: { key: string; label: string; match: BoostingOrderStatus[] | null }[] = [
  { key: 'all', label: 'All', match: null },
  {
    key: 'active',
    label: 'In progress',
    match: ['PENDING', 'IN_PROGRESS', 'PROCESSING'],
  },
  { key: 'done', label: 'Completed', match: ['COMPLETED', 'PARTIAL'] },
  { key: 'closed', label: 'Cancelled', match: ['CANCELED', 'FAILED'] },
];

function progressOf(order: BoostingOrder): number {
  const total = order.quantity || 0;
  const remains = order.remains ?? 0;

  if (total <= 0) return 0;

  const delivered = Math.max(0, Math.min(total, total - remains));

  return Math.round((delivered / total) * 100);
}

function naira(value: string | number): string {
  const numeric = Number(value);

  return Number.isFinite(numeric) ? `₦${numeric.toLocaleString()}` : '—';
}

function when(value: string | null): string {
  if (!value) return '—';

  return new Date(value).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function BoostingOrdersPage() {
  const { orders, loading, busyId, error, clearError, reload, sync, refill, cancel } =
    useBoostingOrders();

  const [filter, setFilter] = useState('all');

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: orders.length };

    for (const entry of FILTERS) {
      if (!entry.match) continue;

      map[entry.key] = orders.filter((order) =>
        entry.match!.includes(order.status),
      ).length;
    }

    return map;
  }, [orders]);

  const visible = useMemo(() => {
    const entry = FILTERS.find((row) => row.key === filter);

    if (!entry?.match) return orders;

    return orders.filter((order) => entry.match!.includes(order.status));
  }, [orders, filter]);

  return (
    <div className="w-full pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#0a1725]">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white">Boosting orders</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Live progress straight from the provider.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void reload()}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition hover:border-orange-300 hover:text-slate-900 dark:hover:text-white"
          >
            Refresh
          </button>

          <Link
            href="/dashboard/boosting"
            className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            New order
          </Link>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={clearError}
            className="text-xs text-rose-700/70 dark:text-rose-300/70 hover:text-rose-900 dark:hover:text-rose-200"
          >
            Dismiss
          </button>
        </div>
      )}

      {!loading && orders.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-1.5">
          {FILTERS.map((entry) => {
            const active = filter === entry.key;

            return (
              <button
                key={entry.key}
                type="button"
                onClick={() => setFilter(entry.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-orange-500 text-white'
                    : 'border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-orange-300 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {entry.label}
                <span
                  className={`ml-1.5 text-[10px] ${
                    active ? 'text-orange-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {counts[entry.key] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {loading && (
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              className="h-32 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60"
            />
          ))}
        </div>
      )}

      {!loading && orders.length === 0 && (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-12 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">You have not placed any orders yet.</p>
          <Link
            href="/dashboard/boosting"
            className="mt-3 inline-block text-sm font-medium text-orange-600 dark:text-orange-400 hover:text-orange-500"
          >
            Browse services →
          </Link>
        </div>
      )}

      {!loading && orders.length > 0 && visible.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No orders match this filter.
          </p>
        </div>
      )}

      <div className="mt-6 space-y-3">
        {visible.map((order) => {
          const progress = progressOf(order);
          const busy = busyId === order.id;
          const canRefill =
            (order.status === 'COMPLETED' || order.status === 'PARTIAL') &&
            !order.refillStatus;
          const canCancel =
            order.status !== 'CANCELED' &&
            order.status !== 'COMPLETED' &&
            order.status !== 'FAILED';

          return (
            <div
              key={order.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white shadow-sm dark:bg-[#0a1725] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={order.status} />
                    <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {order.provider}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      #{order.providerOrderId ?? '—'}
                    </span>
                  </div>

                  <Link href={`/dashboard/boosting/orders/${order.id}`}>
                    <h3 className="mt-2 line-clamp-2 text-sm font-medium text-slate-900 dark:text-white transition hover:text-orange-500">
                      {order.serviceName}
                    </h3>
                  </Link>

                  <p className="mt-1 truncate text-xs text-slate-500">
                    {order.link}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {naira(order.sellingPriceNgn)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {order.quantity.toLocaleString()} units
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                    {when(order.createdAt)}
                  </p>
                </div>
              </div>

              {/* progress */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>
                    Delivered{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {(order.quantity - (order.remains ?? order.quantity)).toLocaleString()}
                    </span>{' '}
                    / {order.quantity.toLocaleString()}
                  </span>
                  <span>{progress}%</span>
                </div>

                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      order.status === 'COMPLETED'
                        ? 'bg-emerald-500'
                        : order.status === 'CANCELED' || order.status === 'FAILED'
                          ? 'bg-rose-500'
                          : 'bg-orange-500'
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              {/* meta + actions */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                <div className="flex flex-wrap gap-3 text-[10px] text-slate-500">
                  <span>Start: {order.startCount?.toLocaleString() ?? '—'}</span>
                  <span>Remains: {order.remains?.toLocaleString() ?? '—'}</span>
                  <span>Synced: {when(order.lastSyncedAt)}</span>
                  {order.refillStatus && (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Refill: {order.refillStatus}
                    </span>
                  )}
                  {order.refundedAt && (
                    <span className="text-emerald-600 dark:text-emerald-400">Refunded</span>
                  )}
                </div>

                <div className="flex gap-2">
                  <Link
                    href={`/dashboard/boosting/orders/${order.id}`}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition hover:border-orange-300 hover:text-slate-900 dark:hover:text-white"
                  >
                    Details
                  </Link>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sync(order.id)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition hover:border-orange-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-40"
                  >
                    {busy ? '…' : 'Sync status'}
                  </button>

                  {canRefill && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void refill(order.id)}
                      className="rounded-lg border border-emerald-600/50 px-3 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-40"
                    >
                      Refill
                    </button>
                  )}

                  {canCancel && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void cancel(order.id)}
                      className="rounded-lg border border-rose-600/50 px-3 py-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-40"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
