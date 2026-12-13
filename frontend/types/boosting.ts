export type BoostingProviderId = 'JAP' | 'PEAKERR';

export type BoostingOrderStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'PARTIAL'
  | 'CANCELED'
  | 'FAILED';

export interface BoostingProvider {
  id: BoostingProviderId;
  label: string;
  /** API key present in the backend env. */
  configured: boolean;
  /** Admin switch — a configured panel can still be turned off. */
  enabled: boolean;
  markupPercent: number;
}

export interface BoostingCategory {
  category: string;
  count: number;
  fromRateUsd: number;
  fromPriceNgn: number;
}

export interface BoostingService {
  /** The panel's numeric service id — this is what you send back on order. */
  id: number;
  name: string;
  type: string;
  category: string;
  min: number;
  max: number;
  refill: boolean;
  cancel: boolean;
  dripfeed: boolean;
  requiresQuantity: boolean;
  requiresComments: boolean;
  rateUsd: number;
  /** NGN per single unit, markup included (e.g. 1.03). */
  unitPriceNgn: number;
  /** NGN per 1000 units, markup included (e.g. 1032). */
  pricePer1000Ngn: number;
  /** NGN for the minimum order, markup included. */
  minPriceNgn: number;
  markupPercent: number;
}

export interface BoostingQuote {
  provider: BoostingProviderId;
  serviceId: number;
  serviceName: string;
  type: string;
  quantity: number;
  min: number;
  max: number;
  costUsd: number;
  markupPercent: number;
  unitPriceNgn: number;
  pricePer1000Ngn: number;
  priceNgn: number;
}

export interface BoostingOrder {
  id: string;
  userId: string;
  provider: BoostingProviderId;
  serviceId: number;
  serviceName: string;
  category: string;
  serviceType: string;
  link: string;
  quantity: number;
  providerOrderId: string | null;
  providerCostUsd: string | null;
  chargeUsd: string | null;
  sellingPriceNgn: string;
  status: BoostingOrderStatus;
  providerStatus: string | null;
  startCount: number | null;
  remains: number | null;
  currency: string;
  refillId: string | null;
  refillStatus: string | null;
  refundedAt: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user?: { id: string; email: string; name: string | null };
}

export interface CreateBoostingOrderPayload {
  provider: BoostingProviderId;
  serviceId: number;
  link: string;
  quantity?: number;
  comments?: string;
  usernames?: string;
  hashtags?: string;
  hashtag?: string;
  username?: string;
  media?: string;
  keywords?: string;
  groups?: string;
  runs?: number;
  interval?: number;
  answerNumber?: number;
  country?: string;
  device?: number;
  typeOfTraffic?: number;
  googleKeyword?: string;
  referringUrl?: string;
  delay?: number;
  expiry?: string;
  min?: number;
  max?: number;
  posts?: number;
  oldPosts?: number;
}

export interface BoostingOrderResult {
  success: boolean;
  message: string;
  order: BoostingOrder;
  chargeUsd: number;
  chargedNgn: number;
}

export interface AdminBoostingProviderRow {
  provider: BoostingProviderId;
  label: string;
  enabled: boolean;
  markupPercent: number;
  configured: boolean;
  baseUrl: string;
  balance: string | null;
  currency: string | null;
  balanceError: string | null;
  activeServices: number;
  orders: number;
}

export interface AdminBoostingOverview {
  providers: AdminBoostingProviderRow[];
  usdToNgn: number;
  defaultMarkupPercent: number;
  minChargeNgn: number;
}

export interface CatalogueSyncResult {
  provider: BoostingProviderId;
  synced: number;
  created?: number;
  updated?: number;
  deactivated?: number;
  skipped?: boolean;
  failed?: boolean;
}
