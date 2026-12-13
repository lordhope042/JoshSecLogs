'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import StatusBadge from '@/components/boosting/StatusBadge';
import { useBoostingOrder } from '@/hooks/useBoosting';
import type { BoostingOrder } from '@/types/boosting';

/* ------------------------------------------------------------------ */
/*                            HELPERS                                 */
/* ------------------------------------------------------------------ */

function naira(value: string | number | null | undefined): string {
  const numeric = Number(value);

  return Number.isFinite(numeric) ? `₦${numeric.toLocaleString()}` : '—';
}

function when(value: string | null | undefined): string {
  if (!value) return '—';

  return new Date(value).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function deliveredOf(order: BoostingOrder): number {
  const total = order.quantity || 0;
  const remains = order.remains ?? 0;

  return Math.max(0, Math.min(total, total - remains));
}

function progressOf(order: BoostingOrder): number {
  if (!order.quantity) return 0;

  return Math.round((deliveredOf(order) / order.quantity) * 100);
}

const TERMINAL = new Set(['COMPLETED', 'PARTIAL', 'CANCELED', 'FAILED']);

/* ------------------------------------------------------------------ */
/*                          SUB-COMPONENTS                            */
/* ------------------------------------------------------------------ */

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800/70 py-2.5 last:border-0">
      <span className="shrink-0 text-xs text-slate-500">{label}</span>
      <span className="min-w-0 break-words text-right text-xs font-medium text-slate-700 dark:text-slate-200">
        {value}
      </span>
    </div>
  );
}

function Copyable({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — ignore */
    }
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="break-all">{value}</span>
      <button
        type="button"
        onClick={() => void copy()}
        className="shrink-0 rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-500 dark:text-slate-400 transition hover:border-orange-300 hover:text-slate-900 dark:hover:text-white"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*                              PAGE                                  */
/* ------------------------------------------------------------------ */

export default function BoostingOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : undefined;

  const {
    order,
    loading,
    busy,
    error,
    notice,
    clearError,
    clearNotice,
    reload,
    sync,
    refill,
    cancel,
  } = useBoostingOrder(id);

  const progress = useMemo(() => (order ? progressOf(order) : 0), [order]);

  const canRefill = Boolean(
    order &&
      (order.status === 'COMPLETED' || order.status === 'PARTIAL') &&
      !order.refillStatus,
  );

  const canCancel = Boolean(
    order &&
      order.status !== 'CANCELED' &&
      order.status !== 'COMPLETED' &&
      order.status !== 'FAILED',
  );

  /* ---- loading / missing ---------------------------------------- */

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-4xl pb-10">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        <div className="mt-6 h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
        <div className="mt-4 h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto w-full max-w-4xl pb-10">
        <Link
          href="/dashboard/boosting/orders"
          className="text-sm text-orange-600 dark:text-orange-400 hover:text-orange-500"
        >
          ← Back to orders
        </Link>

        <div className="mt-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-12 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {error ?? 'This order could not be found.'}
          </p>
          <button
            type="button"
            onClick={() => void reload()}
            className="mt-3 text-sm font-medium text-orange-600 dark:text-orange-400 hover:text-orange-500"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  /* ---- main ------------------------------------------------------ */

  return (
    <div className="mx-auto w-full max-w-4xl pb-10">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/dashboard/boosting/orders"
            className="text-xs text-slate-500 transition hover:text-slate-700 dark:hover:text-slate-300"
          >
            ← Boosting orders
          </Link>

          <h1 className="mt-2 text-xl font-bold leading-snug text-slate-900 dark:text-white sm:text-2xl">
            {order.serviceName}
          </h1>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {order.provider}
            </span>
            <span className="text-[10px] text-slate-500">
              {order.category} · {order.serviceType}
            </span>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void reload()}
            disabled={busy}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:border-orange-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-40"
          >
            Reload
          </button>

          <button
            type="button"
            onClick={() => void sync()}
            disabled={busy}
            className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-orange-600 disabled:opacity-40"
          >
            {busy ? 'Working…' : 'Sync status'}
          </button>
        </div>
      </div>

      {/* banners */}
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

      {notice && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-200">
          <span>{notice}</span>
          <button
            type="button"
            onClick={clearNotice}
            className="text-xs text-emerald-700/70 dark:text-emerald-300/70 hover:text-emerald-900 dark:hover:text-emerald-200"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* progress card */}
      <div className="mt-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white shadow-sm dark:bg-[#0a1725] p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500">
              Delivered
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {deliveredOf(order).toLocaleString()}
              <span className="ml-1 text-sm font-normal text-slate-500">
                / {order.quantity.toLocaleString()}
              </span>
            </p>
          </div>

          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{progress}%</p>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              order.status === 'COMPLETED'
                ? 'bg-emerald-500'
                : order.status === 'CANCELED' || order.status === 'FAILED'
                  ? 'bg-rose-500'
                  : 'bg-orange-500'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">
              Start count
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
              {order.startCount?.toLocaleString() ?? '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">
              Remains
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
              {order.remains?.toLocaleString() ?? '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">
              You paid
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
              {naira(order.sellingPriceNgn)}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">
              Panel status
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-slate-700 dark:text-slate-200">
              {order.providerStatus ?? '—'}
            </p>
          </div>
        </div>
      </div>

      {/* details + timeline */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white shadow-sm dark:bg-[#0a1725] p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Order details
          </h2>

          <div className="mt-2">
            <Row label="Order ID" value={<span className="font-mono text-[11px]">{order.id}</span>} />
            <Row
              label="Provider order"
              value={
                order.providerOrderId ? (
                  <span className="font-mono text-[11px]">#{order.providerOrderId}</span>
                ) : (
                  '—'
                )
              }
            />
            <Row label="Target link" value={<Copyable value={order.link} />} />
            <Row label="Quantity" value={order.quantity.toLocaleString()} />
            <Row label="Placed" value={when(order.createdAt)} />
            <Row label="Last synced" value={when(order.lastSyncedAt)} />
            <Row
              label="Panel charge"
              value={
                order.chargeUsd
                  ? `$${Number(order.chargeUsd).toFixed(4)} ${order.currency}`
                  : '—'
              }
            />
            <Row
              label="Refund"
              value={
                order.refundedAt ? (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {naira(order.sellingPriceNgn)} on {when(order.refundedAt)}
                  </span>
                ) : (
                  'None'
                )
              }
            />
            {order.refillStatus && (
              <Row
                label="Refill"
                value={
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {order.refillStatus}
                    {order.refillId ? ` (#${order.refillId})` : ''}
                  </span>
                }
              />
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white shadow-sm dark:bg-[#0a1725] p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Timeline
          </h2>

          <ol className="mt-3 space-y-4">
            {[
              {
                title: 'Order placed',
                detail: `${naira(order.sellingPriceNgn)} charged to your wallet`,
                at: order.createdAt,
                done: true,
              },
              {
                title: 'Sent to provider',
                detail: order.providerOrderId
                  ? `Accepted as #${order.providerOrderId}`
                  : 'Awaiting provider reference',
                at: order.createdAt,
                done: Boolean(order.providerOrderId),
              },
              {
                title: 'Delivery in progress',
                detail: `${deliveredOf(order).toLocaleString()} of ${order.quantity.toLocaleString()} delivered`,
                at: order.lastSyncedAt,
                done: deliveredOf(order) > 0 || TERMINAL.has(order.status),
              },
              {
                title:
                  order.status === 'CANCELED'
                    ? 'Cancelled & refunded'
                    : order.status === 'FAILED'
                      ? 'Failed'
                      : 'Completed',
                detail:
                  order.status === 'CANCELED'
                    ? order.refundedAt
                      ? `Refunded ${naira(order.sellingPriceNgn)}`
                      : 'Cancelled by provider'
                    : order.status === 'FAILED'
                      ? 'The provider rejected this order'
                      : order.status === 'COMPLETED' || order.status === 'PARTIAL'
                        ? 'All units delivered'
                        : 'Waiting for delivery to finish',
                at: order.updatedAt,
                done: TERMINAL.has(order.status),
              },
            ].map((step, index) => (
              <li key={index} className="relative flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                      step.done
                        ? 'border-orange-500 bg-orange-500'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0a1725]'
                    }`}
                  >
                    {step.done && (
                      <svg viewBox="0 0 10 10" className="h-2 w-2 fill-white">
                        <path d="M3.5 7.5 1 5l.7-.7 1.8 1.8L8.3 1.3 9 2z" />
                      </svg>
                    )}
                  </span>
                  {index < 3 && <span className="mt-1 h-full w-px flex-1 bg-slate-100 dark:bg-slate-800" />}
                </div>

                <div className="min-w-0 pb-1">
                  <p
                    className={`text-xs font-medium ${
                      step.done ? 'text-slate-700 dark:text-slate-200' : 'text-slate-500'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{step.detail}</p>
                  {step.done && step.at && (
                    <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">{when(step.at)}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white shadow-sm dark:bg-[#0a1725] p-4">
        <p className="text-[11px] text-slate-500">
          Refills and cancellations are only available while the provider still
          accepts them.
        </p>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/boosting"
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition hover:border-orange-300 hover:text-slate-900 dark:hover:text-white"
          >
            Order again
          </Link>

          {canRefill && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void refill()}
              className="rounded-lg border border-emerald-600/50 px-3 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-40"
            >
              Request refill
            </button>
          )}

          {canCancel && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void cancel()}
              className="rounded-lg border border-rose-600/50 px-3 py-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-40"
            >
              Cancel & refund
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
