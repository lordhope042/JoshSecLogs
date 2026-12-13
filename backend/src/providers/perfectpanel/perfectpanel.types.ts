/**
 * PerfectPanel API v2 — shared type definitions.
 *
 * Both JustAnotherPanel (JAP) and Peakerr run the PerfectPanel software and
 * expose the exact same API v2 contract, so a single set of types and one
 * client implementation serves both providers.
 *
 * Reference: https://justanotherpanel.com/api  /  https://peakerr.com/api
 */

/** Provider identifiers used across the boosting domain. */
export type BoostingProviderId = 'JAP' | 'PEAKERR';

export const BOOSTING_PROVIDER_IDS: BoostingProviderId[] = ['JAP', 'PEAKERR'];

/** Human-readable labels for each panel. */
export const BOOSTING_PROVIDER_LABELS: Record<BoostingProviderId, string> = {
  JAP: 'JustAnotherPanel',
  PEAKERR: 'Peakerr',
};

/**
 * One catalogue entry from `action=services`.
 *
 * `rate` is the provider's price **per 1000 units** in USD.
 */
export interface PerfectPanelService {
  service: number;
  name: string;
  type: string;
  category: string;
  /** Price per 1000 units, USD. Returned as a string by the API. */
  rate: string;
  min: string | number;
  max: string | number;
  refill: boolean;
  cancel: boolean;
  /** Present on some panels (drip-feed capability flag). */
  dripfeed?: boolean;
}

/** `action=add` success payload. */
export interface PerfectPanelAddOrderResponse {
  order: number;
  charge?: string;
  error?: string;
}

/** `action=status` payload for a single order. */
export interface PerfectPanelOrderStatus {
  charge?: string;
  start_count?: string;
  status?: string;
  remains?: string;
  currency?: string;
  error?: string;
}

/** `action=balance` payload. */
export interface PerfectPanelBalance {
  balance: string;
  currency: string;
  error?: string;
}

/** `action=refill` payload. */
export interface PerfectPanelRefillResponse {
  refill?: string | number;
  error?: string;
}

/** `action=refill_status` payload. */
export interface PerfectPanelRefillStatus {
  status?: string;
  error?: string;
}

/** `action=cancel` — the API returns an array of per-order results. */
export interface PerfectPanelCancelResult {
  order: number;
  cancel?: number | { error: string };
}

/** Params accepted by `action=add`, keyed exactly as the API expects them. */
export interface PerfectPanelAddOrderParams {
  service: number;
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
  answer_number?: number;
  country?: string;
  device?: number;
  type_of_traffic?: number;
  google_keyword?: string;
  referring_url?: string;
  delay?: number;
  expiry?: string;
  min?: number;
  max?: number;
  posts?: number;
  old_posts?: number;
}
