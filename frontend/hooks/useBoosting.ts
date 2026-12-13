'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  cancelBoostingOrder,
  createBoostingOrder,
  getBoostingOrder,
  getBoostingOrders,
  getBoostingProviders,
  getBoostingServices,
  newIdempotencyKey,
  refillBoostingOrder,
  syncBoostingOrder,
} from '@/services/boosting';

import type {
  BoostingOrder,
  BoostingOrderResult,
  BoostingProvider,
  BoostingProviderId,
  BoostingService,
  CreateBoostingOrderPayload,
} from '@/types/boosting';

function messageOf(error: unknown): string {
  const anyError = error as any;

  return (
    anyError?.response?.data?.message ??
    anyError?.response?.data?.error ??
    anyError?.message ??
    'Something went wrong.'
  );
}

const PROVIDER_CACHE_TTL_MS = 60_000;
const SERVICE_CACHE_TTL_MS = 90_000;
let providersCache: { rows: BoostingProvider[]; updatedAt: number } | null = null;
let providersRequest: Promise<BoostingProvider[]> | null = null;
const catalogueCache = new Map<BoostingProviderId, { rows: BoostingService[]; updatedAt: number }>();
const catalogueRequests = new Map<string, Promise<BoostingService[]>>();

function loadProviders(): Promise<BoostingProvider[]> {
  if (providersRequest) return providersRequest;
  providersRequest = getBoostingProviders()
    .then((rows) => {
      providersCache = { rows, updatedAt: Date.now() };
      return rows;
    })
    .finally(() => { providersRequest = null; });
  return providersRequest;
}

function loadCatalogue(provider: BoostingProviderId, live = false): Promise<BoostingService[]> {
  const requestKey = `${provider}:${live ? 'live' : 'cached'}`;
  const existing = catalogueRequests.get(requestKey);
  if (existing) return existing;

  const request = getBoostingServices({ provider, ...(live ? { live: true } : {}) })
    .then((rows) => {
      catalogueCache.set(provider, { rows, updatedAt: Date.now() });
      return rows;
    })
    .finally(() => { catalogueRequests.delete(requestKey); });
  catalogueRequests.set(requestKey, request);
  return request;
}

/* ==================================================================== */
/*                        CATALOGUE HOOK                                */
/* ==================================================================== */

export function useBoostingCatalogue() {
  const [providers, setProviders] = useState<BoostingProvider[]>([]);
  const [provider, setProvider] = useState<BoostingProviderId | null>(null);
  const [services, setServices] = useState<BoostingService[]>([]);
  const [search, setSearch] = useState('');

  const [loadingProviders, setLoadingProviders] = useState(true);
  const [loadingServices, setLoadingServices] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentProvider = useRef(provider);
  currentProvider.current = provider;

  useEffect(() => {
    let cancelled = false;
    const cached = providersCache;

    if (cached) {
      setProviders(cached.rows);
      const usable = cached.rows.find((row) => row.configured && row.enabled);
      setProvider(usable?.id ?? null);
      setLoadingProviders(false);
    }

    if (cached && Date.now() - cached.updatedAt < PROVIDER_CACHE_TTL_MS) {
      return () => { cancelled = true; };
    }

    (async () => {
      try {
        const rows = await loadProviders();
        if (cancelled) return;
        setProviders(rows);
        const usable = rows.find((row) => row.configured && row.enabled);
        setProvider(usable?.id ?? null);
      } catch (err) {
        if (!cancelled && !cached) setError(messageOf(err));
      } finally {
        if (!cancelled) setLoadingProviders(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!provider) {
      setServices([]);
      setLoadingServices(false);
      return;
    }

    let cancelled = false;
    const cached = catalogueCache.get(provider);
    const cacheIsFresh = Boolean(cached && Date.now() - cached.updatedAt < SERVICE_CACHE_TTL_MS);
    setServices(cached?.rows ?? []);
    setLoadingServices(!cached);
    setError(null);

    if (cacheIsFresh) {
      return () => { cancelled = true; };
    }

    (async () => {
      try {
        // Load the backend's local mirror first; do not block the customer UI
        // on a live supplier request. A separate refresh action can sync live.
        const rows = await loadCatalogue(provider, false);
        if (!cancelled) setServices(rows);
      } catch (err) {
        if (!cancelled && !cached) setError(messageOf(err));
      } finally {
        if (!cancelled) setLoadingServices(false);
      }
    })();

    return () => { cancelled = true; };
  }, [provider]);

  const refreshServices = useCallback(async () => {
    if (!provider) return;
    setLoadingServices(true);
    setError(null);
    const requestedProvider = provider;
    try {
      const rows = await loadCatalogue(requestedProvider, true);
      if (currentProvider.current === requestedProvider) setServices(rows);
    } catch (err) {
      if (currentProvider.current === requestedProvider) setError(messageOf(err));
    } finally {
      if (currentProvider.current === requestedProvider) setLoadingServices(false);
    }
  }, [provider]);

  const activeProvider = useMemo(
    () => providers.find((row) => row.id === provider) ?? null,
    [providers, provider],
  );

  return {
    providers,
    provider,
    setProvider,
    activeProvider,
    services,
    search,
    setSearch,
    loadingProviders,
    loadingServices,
    error,
    clearError: () => setError(null),
    refreshServices,
  };
}

/* ==================================================================== */
/*                          ORDERS HOOK                                 */
/* ==================================================================== */

export function useBoostingOrders() {
  const [orders, setOrders] = useState<BoostingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);

    try {
      setOrders(await getBoostingOrders());
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const patchOrder = useCallback((id: string, patch: Partial<BoostingOrder>) => {
    setOrders((current) =>
      current.map((order) => (order.id === id ? { ...order, ...patch } : order)),
    );
  }, []);

  const sync = useCallback(
    async (id: string) => {
      setBusyId(id);

      try {
        const remote = await syncBoostingOrder(id);

        patchOrder(id, {
          status: (remote as any).mappedStatus ?? remote.status,
          providerStatus: remote.providerStatus ?? null,
          startCount: remote.startCount ?? null,
          remains: remote.remains ?? null,
          lastSyncedAt: new Date().toISOString(),
        });
      } catch (err) {
        setError(messageOf(err));
      } finally {
        setBusyId(null);
      }
    },
    [patchOrder],
  );

  const refill = useCallback(
    async (id: string) => {
      setBusyId(id);

      try {
        await refillBoostingOrder(id);
        patchOrder(id, { refillStatus: 'Requested' });
      } catch (err) {
        setError(messageOf(err));
      } finally {
        setBusyId(null);
      }
    },
    [patchOrder],
  );

  const cancel = useCallback(
    async (id: string) => {
      setBusyId(id);

      try {
        await cancelBoostingOrder(id);
        patchOrder(id, {
          status: 'CANCELED',
          refundedAt: new Date().toISOString(),
        });
      } catch (err) {
        setError(messageOf(err));
      } finally {
        setBusyId(null);
      }
    },
    [patchOrder],
  );

  return {
    orders,
    loading,
    busyId,
    error,
    clearError: () => setError(null),
    reload,
    sync,
    refill,
    cancel,
  };
}

/* ==================================================================== */
/*                     SINGLE-ORDER HOOK                                */
/* ==================================================================== */

/**
 * Loads one order and exposes the same sync / refill / cancel actions as the
 * list hook, but against a single record. Used by the order detail page.
 */
export function useBoostingOrder(id: string | undefined) {
  const [order, setOrder] = useState<BoostingOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      setOrder(await getBoostingOrder(id));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const sync = useCallback(async () => {
    if (!id) return;

    setBusy(true);
    setNotice(null);

    try {
      const remote = await syncBoostingOrder(id);

      setOrder((current) =>
        current
          ? {
              ...current,
              status: ((remote as any).mappedStatus ?? remote.status) as any,
              providerStatus: remote.providerStatus ?? null,
              startCount: remote.startCount ?? null,
              remains: remote.remains ?? null,
              lastSyncedAt: new Date().toISOString(),
              ...((remote as any).refunded
                ? { refundedAt: new Date().toISOString() }
                : {}),
            }
          : current,
      );

      setNotice(
        (remote as any).refunded
          ? 'Order was cancelled by the provider — your wallet has been refunded.'
          : 'Status refreshed from the provider.',
      );
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }, [id]);

  const refill = useCallback(async () => {
    if (!id) return;

    setBusy(true);
    setNotice(null);

    try {
      const result = await refillBoostingOrder(id);

      setOrder((current) =>
        current
          ? {
              ...current,
              refillStatus: 'Requested',
              refillId: result.refillId ? String(result.refillId) : current.refillId,
            }
          : current,
      );

      setNotice('Refill requested. The provider will top the order back up.');
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }, [id]);

  const cancel = useCallback(async () => {
    if (!id) return;

    setBusy(true);
    setNotice(null);

    try {
      const result = await cancelBoostingOrder(id);

      setOrder((current) =>
        current
          ? {
              ...current,
              status: 'CANCELED',
              providerStatus: 'Canceled',
              refundedAt: result.refunded
                ? new Date().toISOString()
                : current.refundedAt,
            }
          : current,
      );

      setNotice(
        result.refunded
          ? 'Order cancelled — the amount has been returned to your wallet.'
          : 'Order cancelled.',
      );
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }, [id]);

  return {
    order,
    loading,
    busy,
    error,
    notice,
    clearError: () => setError(null),
    clearNotice: () => setNotice(null),
    reload,
    sync,
    refill,
    cancel,
  };
}

/* ==================================================================== */
/*                       PLACE-ORDER HOOK                               */
/* ==================================================================== */

/**
 * Wraps order placement so the component only deals with a single async call.
 *
 * A fresh idempotency key is minted per *form session* — if the request fails
 * with a network error the same key is reused on retry, which is exactly what
 * the backend needs to avoid double-charging.
 */
export function usePlaceBoostingOrder() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BoostingOrderResult | null>(null);

  const place = useCallback(
    async (payload: CreateBoostingOrderPayload, key?: string) => {
      setSubmitting(true);
      setError(null);

      const idempotencyKey = key ?? newIdempotencyKey();

      try {
        const placed = await createBoostingOrder(payload, idempotencyKey);

        setResult(placed);

        return { ok: true as const, result: placed, idempotencyKey };
      } catch (err) {
        const message = messageOf(err);

        setError(message);

        return { ok: false as const, error: message, idempotencyKey };
      } finally {
        setSubmitting(false);
      }
    },
    [],
  );

  return { submitting, error, result, submit: place, reset: () => setResult(null) };
}
