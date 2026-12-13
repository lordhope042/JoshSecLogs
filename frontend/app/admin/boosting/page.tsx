'use client';

import { useCallback, useEffect, useState } from 'react';

import StatusBadge from '@/components/boosting/StatusBadge';
import {
  getAdminBoostingOrders,
  getAdminBoostingOverview,
  syncBoostingCatalogue,
  updateBoostingSetting,
} from '@/services/boosting';
import type {
  AdminBoostingOverview,
  BoostingOrder,
  BoostingProviderId,
} from '@/types/boosting';

function naira(value: string | number): string {
  const numeric = Number(value);

  return Number.isFinite(numeric) ? `₦${numeric.toLocaleString()}` : '—';
}

export default function AdminBoostingPage() {
  const [overview, setOverview] = useState<AdminBoostingOverview | null>(null);
  const [orders, setOrders] = useState<BoostingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [data, rows] = await Promise.all([
        getAdminBoostingOverview(),
        getAdminBoostingOrders({ take: 50 }),
      ]);

      setOverview(data);
      setOrders(rows);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ?? err?.message ?? 'Failed to load data.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleProvider = async (
    provider: BoostingProviderId,
    enabled: boolean,
  ) => {
    setBusy(`toggle-${provider}`);

    try {
      await updateBoostingSetting({ provider, enabled });
      await load();
      setNotice(`${provider} ${enabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Update failed.');
    } finally {
      setBusy(null);
    }
  };

  const changeMarkup = async (
    provider: BoostingProviderId,
    markupPercent: number,
  ) => {
    setBusy(`markup-${provider}`);

    try {
      await updateBoostingSetting({ provider, markupPercent });
      await load();
      setNotice(`${provider} markup set to ${markupPercent}%.`);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Update failed.');
    } finally {
      setBusy(null);
    }
  };

  const sync = async (provider: BoostingProviderId) => {
    setBusy(`sync-${provider}`);

    try {
      const result = await syncBoostingCatalogue(provider);

      setNotice(
        `${provider}: ${result.synced} services synced` +
          (result.created !== undefined ? ` (${result.created} new, ${result.updated} refreshed, ${result.deactivated} retired)` : ''),
      );

      await load();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Sync failed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Boosting providers</h1>
          <p className="mt-1 text-sm text-slate-400">
            Panel balances, markup and catalogue sync.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs text-rose-300/70 hover:text-rose-200"
          >
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs text-emerald-300/70 hover:text-emerald-200"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading && !overview && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[0, 1].map((key) => (
            <div
              key={key}
              className="h-56 animate-pulse rounded-xl bg-slate-800/60"
            />
          ))}
        </div>
      )}

      {/* provider cards */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {overview?.providers.map((row) => (
          <div
            key={row.provider}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">
                  {row.label}
                </h2>
                <p className="mt-0.5 break-all text-[11px] text-slate-500">
                  {row.baseUrl}
                </p>
              </div>

              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                  row.configured
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                {row.configured ? 'Key set' : 'No API key'}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-500">Panel balance</dt>
                <dd className="mt-0.5 font-semibold text-white">
                  {row.balance
                    ? `${row.balance} ${row.currency ?? ''}`.trim()
                    : row.balanceError
                      ? '—'
                      : '…'}
                </dd>
                {row.balanceError && (
                  <dd className="mt-0.5 text-[10px] text-rose-400">
                    {row.balanceError}
                  </dd>
                )}
              </div>

              <div>
                <dt className="text-slate-500">Active services</dt>
                <dd className="mt-0.5 font-semibold text-white">
                  {row.activeServices.toLocaleString()}
                </dd>
              </div>

              <div>
                <dt className="text-slate-500">Orders</dt>
                <dd className="mt-0.5 font-semibold text-white">
                  {row.orders.toLocaleString()}
                </dd>
              </div>

              <div>
                <dt className="text-slate-500">Status</dt>
                <dd className="mt-0.5">
                  <span
                    className={`text-xs font-semibold ${
                      row.enabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {row.enabled ? 'Live' : 'Disabled'}
                  </span>
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-800 pt-4">
              <label className="flex-1">
                <span className="mb-1 block text-[11px] text-slate-500">
                  Markup %
                </span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  defaultValue={row.markupPercent}
                  onBlur={(event) => {
                    const value = Number(event.target.value);

                    if (Number.isFinite(value) && value !== row.markupPercent) {
                      void changeMarkup(row.provider, value);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white outline-none focus:border-indigo-500"
                />
              </label>

              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void toggleProvider(row.provider, !row.enabled)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
                  row.enabled
                    ? 'border-rose-600/50 text-rose-300 hover:bg-rose-500/10'
                    : 'border-emerald-600/50 text-emerald-300 hover:bg-emerald-500/10'
                }`}
              >
                {row.enabled ? 'Disable' : 'Enable'}
              </button>

              <button
                type="button"
                disabled={busy !== null || !row.configured}
                onClick={() => void sync(row.provider)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-40"
              >
                {busy === `sync-${row.provider}` ? 'Syncing…' : 'Sync catalogue'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {overview && (
        <p className="mt-3 text-[11px] text-slate-500">
          USD→NGN rate: ₦{overview.usdToNgn.toLocaleString()} · default markup{' '}
          {overview.defaultMarkupPercent}% · minimum charge ₦
          {overview.minChargeNgn.toLocaleString()}
        </p>
      )}

      {/* recent orders */}
      <div className="mt-8">
        <h2 className="text-base font-semibold text-white">Recent orders</h2>

        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-slate-900/80 text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Order</th>
                <th className="px-4 py-2.5">User</th>
                <th className="px-4 py-2.5">Service</th>
                <th className="px-4 py-2.5">Qty</th>
                <th className="px-4 py-2.5">Charged</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No boosting orders yet.
                  </td>
                </tr>
              )}

              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-900/40">
                  <td className="px-4 py-2.5 font-mono text-[10px] text-slate-400">
                    #{order.providerOrderId ?? order.id.slice(0, 8)}
                    <span className="ml-1 text-slate-600">({order.provider})</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">
                    {order.user?.email ?? order.userId.slice(0, 8)}
                  </td>
                  <td className="max-w-[240px] truncate px-4 py-2.5 text-slate-300">
                    {order.serviceName}
                  </td>
                  <td className="px-4 py-2.5 text-slate-400">
                    {order.quantity.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-white">
                    {naira(order.sellingPriceNgn)}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
