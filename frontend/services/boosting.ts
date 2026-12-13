import api from '@/lib/axios';

import type {
  AdminBoostingOverview,
  BoostingCategory,
  BoostingOrder,
  BoostingOrderResult,
  BoostingProvider,
  BoostingProviderId,
  BoostingQuote,
  BoostingService,
  CatalogueSyncResult,
  CreateBoostingOrderPayload,
} from '@/types/boosting';

/**
 * All boosting endpoints live under `/api/v1/boosting` (and `/admin/boosting`).
 *
 * `lib/axios` already unwraps `response.data`, so every call below resolves
 * straight to the payload.
 */

/* ------------------------------------------------------------------ */
/*                          CATALOGUE                                 */
/* ------------------------------------------------------------------ */

export async function getBoostingProviders(): Promise<BoostingProvider[]> {
  return api.get('/boosting/providers');
}

export async function getBoostingCategories(
  provider: BoostingProviderId,
): Promise<BoostingCategory[]> {
  return api.get('/boosting/categories', { params: { provider } });
}

export async function getBoostingServices(params: {
  provider: BoostingProviderId;
  category?: string;
  search?: string;
  live?: boolean;
}): Promise<BoostingService[]> {
  return api.get('/boosting/services', {
    // A live listing asks the backend to contact the supplier and refresh its
    // local mirror, so allow longer than the normal 20-second API timeout.
    ...(params.live ? { timeout: 60_000 } : {}),
    params: {
      provider: params.provider,
      ...(params.category ? { category: params.category } : {}),
      ...(params.search ? { search: params.search } : {}),
      ...(params.live ? { live: 'true' } : {}),
    },
  });
}

/* ------------------------------------------------------------------ */
/*                            QUOTE                                   */
/* ------------------------------------------------------------------ */

export async function quoteBoostingOrder(payload: {
  provider: BoostingProviderId;
  serviceId: number;
  quantity?: number;
  comments?: string;
}): Promise<BoostingQuote> {
  return api.post('/boosting/quote', payload);
}

/* ------------------------------------------------------------------ */
/*                            ORDERS                                  */
/* ------------------------------------------------------------------ */

/** RFC4122-ish idempotency key — good enough and unique per attempt. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random()
    .toString(36)
    .slice(2)}`;
}

export async function createBoostingOrder(
  payload: CreateBoostingOrderPayload,
  idempotencyKey: string,
): Promise<BoostingOrderResult> {
  return api.post('/boosting/orders', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export async function getBoostingOrders(params?: {
  provider?: BoostingProviderId;
  status?: string;
}): Promise<BoostingOrder[]> {
  return api.get('/boosting/orders', { params });
}

export async function getBoostingOrder(id: string): Promise<BoostingOrder> {
  return api.get(`/boosting/orders/${id}`);
}

export async function syncBoostingOrder(
  id: string,
): Promise<BoostingOrder & { mappedStatus?: string; refunded?: boolean }> {
  return api.post(`/boosting/orders/${id}/sync`);
}

export async function refillBoostingOrder(
  id: string,
): Promise<{ success: boolean; refillId: string | number | null; message: string }> {
  return api.post(`/boosting/orders/${id}/refill`);
}

export async function cancelBoostingOrder(
  id: string,
): Promise<{ success: boolean; status: string; refunded: boolean }> {
  return api.post(`/boosting/orders/${id}/cancel`);
}

/* ------------------------------------------------------------------ */
/*                            ADMIN                                   */
/* ------------------------------------------------------------------ */

export async function getAdminBoostingOverview(): Promise<AdminBoostingOverview> {
  return api.get('/admin/boosting/overview');
}

export async function updateBoostingSetting(payload: {
  provider: BoostingProviderId;
  enabled?: boolean;
  markupPercent?: number;
}) {
  return api.patch('/admin/boosting/settings', payload);
}

export async function syncBoostingCatalogue(
  provider: BoostingProviderId,
): Promise<CatalogueSyncResult> {
  return api.post(`/admin/boosting/sync/${provider}`);
}

export async function updateBoostingService(
  provider: BoostingProviderId,
  serviceId: number,
  payload: { markupPercent?: number | null; active?: boolean },
) {
  return api.patch(`/admin/boosting/services/${provider}/${serviceId}`, payload);
}

export async function getAdminBoostingOrders(params?: {
  provider?: BoostingProviderId;
  take?: number;
  status?: string;
  search?: string;
}): Promise<BoostingOrder[]> {
  return api.get('/admin/boosting/orders', { params });
}

export async function getAdminBoostingOrderCounts(): Promise<Record<string, number>> {
  return api.get('/admin/boosting/orders/counts');
}
