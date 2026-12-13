import {
  BadGatewayException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';

import {
  BoostingProviderId,
  PerfectPanelAddOrderParams,
  PerfectPanelAddOrderResponse,
  PerfectPanelBalance,
  PerfectPanelCancelResult,
  PerfectPanelOrderStatus,
  PerfectPanelRefillResponse,
  PerfectPanelRefillStatus,
  PerfectPanelService,
} from './perfectpanel.types';

export interface PerfectPanelClientConfig {
  provider: BoostingProviderId;
  baseUrl: string;
  apiKey: string;
}

/**
 * Thin, typed wrapper around the PerfectPanel API v2.
 *
 * Every call is a `POST` to `<baseUrl>` with a form-encoded body containing
 * `key` (the panel API key) and `action` (the operation). The panel signals
 * application-level failures with HTTP 200 and a body of `{ "error": "..." }`,
 * so responses are inspected for that envelope and surfaced as a
 * BadGatewayException carrying the panel's own message.
 */
@Injectable()
export class PerfectPanelClient {
  private readonly logger = new Logger(PerfectPanelClient.name);

  constructor(
    private readonly http: HttpService,
    private readonly config: PerfectPanelClientConfig,
  ) {}

  get provider(): BoostingProviderId {
    return this.config.provider;
  }

  /* ============================================================
                          CORE REQUEST
  ============================================================ */

  private async call<T>(
    action: string,
    params: Record<string, string | number | undefined> = {},
  ): Promise<T> {
    const body = new URLSearchParams();
    body.set('key', this.config.apiKey);
    body.set('action', action);

    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === '') continue;
      body.set(key, String(value));
    }

    try {
      const { data } = await firstValueFrom(
        this.http.post<T>(this.config.baseUrl, body.toString(), {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          timeout: 30_000,
        }),
      );

      // PerfectPanel reports errors with HTTP 200 + { error: "..." }.
      if (
        data &&
        typeof data === 'object' &&
        !Array.isArray(data) &&
        typeof (data as { error?: unknown }).error === 'string'
      ) {
        const message = String((data as unknown as { error: string }).error);

        this.logger.warn(
          `[${this.config.provider}] ${action} returned error: ${message}`,
        );

        throw new BadGatewayException(`${this.config.provider}: ${message}`);
      }

      return data;
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;

      const err = error as AxiosError;

      this.logger.error(
        `[${this.config.provider}] ${action} failed — status=${
          err.response?.status ?? 'n/a'
        } body=${JSON.stringify(err.response?.data ?? err.message)}`,
      );

      throw new BadGatewayException(
        `${this.config.provider} request failed. Please try again.`,
      );
    }
  }

  /* ============================================================
                            ACCOUNT
  ============================================================ */

  /** `action=balance` — panel account balance. */
  balance(): Promise<PerfectPanelBalance> {
    return this.call<PerfectPanelBalance>('balance');
  }

  /* ============================================================
                            CATALOGUE
  ============================================================ */

  /** `action=services` — the full service catalogue. */
  async services(): Promise<PerfectPanelService[]> {
    const data = await this.call<PerfectPanelService[] | { error: string }>(
      'services',
    );

    if (!Array.isArray(data)) {
      throw new BadGatewayException(
        `${this.config.provider}: unexpected services payload.`,
      );
    }

    return data;
  }

  /* ============================================================
                            ORDERS
  ============================================================ */

  /** `action=add` — place an order. */
  addOrder(
    params: PerfectPanelAddOrderParams,
  ): Promise<PerfectPanelAddOrderResponse> {
    return this.call<PerfectPanelAddOrderResponse>('add', { ...params });
  }

  /** `action=status` — status of a single order. */
  orderStatus(orderId: string | number): Promise<PerfectPanelOrderStatus> {
    return this.call<PerfectPanelOrderStatus>('status', { order: orderId });
  }

  /** `action=status&orders=…` — status of up to 100 orders at once. */
  ordersStatus(
    orderIds: Array<string | number>,
  ): Promise<Record<string, PerfectPanelOrderStatus>> {
    return this.call<Record<string, PerfectPanelOrderStatus>>('status', {
      orders: orderIds.join(','),
    });
  }

  /** `action=refill` — request a refill for an order. */
  refill(orderId: string | number): Promise<PerfectPanelRefillResponse> {
    return this.call<PerfectPanelRefillResponse>('refill', { order: orderId });
  }

  /** `action=refill_status` — status of a refill request. */
  refillStatus(refillId: string | number): Promise<PerfectPanelRefillStatus> {
    return this.call<PerfectPanelRefillStatus>('refill_status', {
      refill: refillId,
    });
  }

  /** `action=cancel` — request cancellation (returns per-order results). */
  cancel(orderIds: Array<string | number>): Promise<PerfectPanelCancelResult[]> {
    return this.call<PerfectPanelCancelResult[]>('cancel', {
      orders: orderIds.join(','),
    });
  }
}
