'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import StatusBadge from '@/components/boosting/StatusBadge';
import {
  getAdminBoostingOrderCounts,
  getAdminBoostingOrders,
} from '@/services/boosting';
import type {
  BoostingOrder,
  BoostingOrderStatus,
  BoostingProviderId,
} from '@/types/boosting';

type Tab = {
  key: string;
  label: string;
  /** Statuses the tab asks the API for. `null` means "everything". */
  statuses: BoostingOrderStatus[] | null;
};

const TABS: Tab[] = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'pending', label: 'Pending', statuses: ['PENDING'] },
  {
    key: 'ongoing',
    label: 'Ongoing',
    statuses: ['PROCESSING', 'IN_PROGRESS'],
  },
  { key: 'completed', label: 'Completed', statuses: ['COMPLETED'] },
  { key: 'partial', label: 'Partial', statuses: ['PARTIAL'] },
  { key: 'cancelled', label: 'Cancelled', statuses: ['CANCELED'] },
  { key: 'failed', label: 'Failed', statuses: ['FAILED'] },
];

const PROVIDERS: { key: string; label: string }[] = [
  { key: '', label: 'All panels' },
  { key: 'JAP', label: 'JustAnotherPanel' },
  { key: 'PEAKERR', label: 'Peakerr' },
];

function naira(value: string | number): string {
  const numeric = Number(value);

  return Number.isFinite(numeric) ? `\u20a6${numeric.toLocaleString()}` : '\u2014';
}

/** How much of the order the panel has actually delivered. */
function progressOf(order: BoostingOrder): number {
  const total = order.quantity || 0;

  if (total <= 0) return 0;

  const remains = Math.max(0, Math.min(total, order.remains ?? total));
  const delivered = total - remains;

  return Math.round((delivered / total) * 100);
}

function when(value: string | null): string {
  if (!value) return '\u2014';

  return new Date(value).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminBoostingOrdersPage() {
  const [orders, setOrders] = useState<BoostingOrder[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [tab, setTab] = useState<string>('all');
  const [provider, setProvider] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [debounced, setDebounced] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* debounce the search box so typing doesn't hammer the API */
  useEffect(() => {
    const id = setTimeout(() => setDebounced(search.trim()), 350);

    return () => clearTimeout(id);
  }, [search]);

  const active = useMemo(
    () => TABS.find((t) => t.key === tab) ?? TABS[0],
    [tab],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const rows = await getAdminBoostingOrders({
        take: 200,
        ...(active.statuses ? { status: active.statuses.join(',') } : {}),
        ...(provider ? { provider: provider as BoostingProviderId } : {}),
        ...(debounced ? { search: debounced } : {}),
      });

      setOrders(rows);

      /* counts are a nicety - never let them break the list */
      try {
        setCounts((await getAdminBoostingOrderCounts()) ?? {});
      } catch {
        setCounts({});
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ?? err?.message ?? 'Failed to load orders.',
      );
    } finally {
      setLoading(false);
    }
  }, [active, provider, debounced]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalFor = (t: Tab): number => {
    if (!t.statuses) {
      return Object.values(counts).reduce((sum, n) => sum + n, 0);
    }

    return t.statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  };

  return (
    <div className="p-6 text-gray-900 dark:text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Boosting orders</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">
            Every social-boosting order across all customers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/boosting"
            className="rounded-lg border border-gray-300 dark:border-zinc-700 px-3 py-2 text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800"
          >
            Providers &amp; catalogue
          </Link>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-600"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* tabs */}
      <div className="mt-5 flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const isActive = t.key === tab;

          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={
                'rounded-lg px-3 py-1.5 text-xs font-medium transition ' +
                (isActive
                  ? 'bg-orange-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-orange-50 hover:text-orange-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white')
              }
            >
              {t.label}
              <span
                className={
                  'ml-1.5 rounded px-1.5 py-0.5 text-[10px] ' +
                  (isActive ? 'bg-orange-600 text-white' : 'bg-gray-200 text-gray-600 dark:bg-zinc-800 dark:text-zinc-400')
                }
              >
                {totalFor(t)}
              </span>
            </button>
          );
        })}
      </div>

      {/* filters */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search email, order id, link or service…"
          className="w-full max-w-sm rounded-lg border border-gray-200 dark:border-zinc-800 bg-gray-100 dark:bg-zinc-800 px-3 py-2 text-xs text-gray-700 dark:text-zinc-200 placeholder:text-gray-400 dark:placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
        />

        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="rounded-lg border border-gray-200 dark:border-zinc-800 bg-gray-100 dark:bg-zinc-800 px-3 py-2 text-xs text-gray-700 dark:text-zinc-200 focus:border-orange-500 focus:outline-none"
        >
          {PROVIDERS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>

        {debounced && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="text-xs text-gray-500 dark:text-zinc-500 underline hover:text-gray-900 dark:hover:text-white"
          >
            clear search
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* table */}
      <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80">
        <table className="w-full min-w-[980px] text-left text-xs">
          <thead className="bg-gray-50 dark:bg-zinc-900/80 text-[10px] uppercase tracking-wider text-gray-500 dark:text-zinc-500">
            <tr>
              <th className="px-4 py-2.5">Order</th>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5">Service</th>
              <th className="px-4 py-2.5">Target</th>
              <th className="px-4 py-2.5">Qty</th>
              <th className="px-4 py-2.5">Progress</th>
              <th className="px-4 py-2.5">Charged</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-zinc-800">
            {loading && orders.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-gray-500 dark:text-zinc-500">
                  Loading orders…
                </td>
              </tr>
            )}

            {!loading && orders.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-gray-500 dark:text-zinc-500">
                  No orders in this tab.
                </td>
              </tr>
            )}

            {orders.map((order) => {
              const pct = progressOf(order);

              return (
                <tr key={order.id} className="hover:bg-gray-50 dark:hover:bg-zinc-800/50">
                  <td className="px-4 py-2.5 font-mono text-[10px] text-gray-500 dark:text-zinc-400">
                    #{order.providerOrderId ?? order.id.slice(0, 8)}
                    <span className="ml-1 text-gray-500 dark:text-zinc-500">({order.provider})</span>
                  </td>

                  <td className="px-4 py-2.5 text-gray-700 dark:text-zinc-300">
                    {order.user?.email ?? order.userId.slice(0, 8)}
                  </td>

                  <td className="max-w-[220px] truncate px-4 py-2.5 text-gray-700 dark:text-zinc-300">
                    {order.serviceName}
                  </td>

                  <td className="max-w-[200px] truncate px-4 py-2.5">
                    <a
                      href={order.link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-orange-600 dark:text-orange-400 hover:underline"
                    >
                      {order.link}
                    </a>
                  </td>

                  <td className="px-4 py-2.5 text-gray-500 dark:text-zinc-400">
                    {order.quantity.toLocaleString()}
                  </td>

                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-gray-500 dark:text-zinc-500">{pct}%</span>
                    </div>
                  </td>

                  <td className="px-4 py-2.5 font-medium text-gray-900 dark:text-white">
                    {naira(order.sellingPriceNgn)}
                  </td>

                  <td className="px-4 py-2.5">
                    <StatusBadge status={order.status} />
                  </td>

                  <td className="px-4 py-2.5 text-gray-500 dark:text-zinc-500">
                    {when(order.createdAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[11px] text-gray-500 dark:text-zinc-500">
        Showing up to 200 orders per tab. Use the search box to narrow by customer
        email, panel order id, target link or service name.
      </p>
    </div>
  );
}
