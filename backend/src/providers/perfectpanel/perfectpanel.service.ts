import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';

import { PerfectPanelClient } from './perfectpanel.client';
import {
  BOOSTING_PROVIDER_IDS,
  BoostingProviderId,
  PerfectPanelBalance,
  PerfectPanelService as PanelService,
} from './perfectpanel.types';

interface ProviderRuntime {
  client: PerfectPanelClient | null;
  baseUrl: string;
  configured: boolean;
}

/** Catalogue cache TTL — panel catalogues are large and change slowly. */
const CATALOGUE_TTL_MS = 5 * 60 * 1000;

/**
 * Owns one PerfectPanelClient per configured panel and caches the (large)
 * service catalogues so repeated page loads do not hammer the providers.
 *
 * Configuration is entirely env-driven:
 *
 *   JAP_API_KEY / JAP_BASE_URL          (default https://justanotherpanel.com/api/v2)
 *   PEAKERR_API_KEY / PEAKERR_BASE_URL  (default https://peakerr.com/api/v2)
 *
 * A provider with no API key is reported as unavailable instead of throwing at
 * boot, so the app runs fine with only one panel configured.
 */
@Injectable()
export class PerfectPanelService {
  private readonly logger = new Logger(PerfectPanelService.name);
  private readonly providers = new Map<BoostingProviderId, ProviderRuntime>();
  private readonly catalogueCache = new Map<
    BoostingProviderId,
    { at: number; services: PanelService[] }
  >();

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {
    this.providers.set('JAP', this.build('JAP'));
    this.providers.set('PEAKERR', this.build('PEAKERR'));
  }

  private build(provider: BoostingProviderId): ProviderRuntime {
    const apiKey = (this.config.get<string>(`${provider}_API_KEY`) ?? '').trim();
    const baseUrl = (
      this.config.get<string>(`${provider}_BASE_URL`) ??
      (provider === 'JAP'
        ? 'https://justanotherpanel.com/api/v2'
        : 'https://peakerr.com/api/v2')
    ).replace(/\/$/, '');

    if (!apiKey) {
      this.logger.warn(
        `${provider} boosting provider disabled — ${provider}_API_KEY is not set.`,
      );

      return { client: null, baseUrl, configured: false };
    }

    return {
      client: new PerfectPanelClient(this.http, {
        provider,
        baseUrl,
        apiKey,
      }),
      baseUrl,
      configured: true,
    };
  }

  /* ============================================================
                        PROVIDER REGISTRY
  ============================================================ */

  /** Providers that have an API key configured. */
  availableProviders(): BoostingProviderId[] {
    return BOOSTING_PROVIDER_IDS.filter(
      (id) => this.providers.get(id)?.configured,
    );
  }

  isConfigured(provider: BoostingProviderId): boolean {
    return this.providers.get(provider)?.configured ?? false;
  }

  /** Resolve a client, or fail with a clear 503 for unconfigured panels. */
  client(provider: BoostingProviderId): PerfectPanelClient {
    const runtime = this.providers.get(provider);

    if (!runtime?.client) {
      throw new ServiceUnavailableException(
        `${provider} is not configured on this server.`,
      );
    }

    return runtime.client;
  }

  baseUrl(provider: BoostingProviderId): string {
    return this.providers.get(provider)?.baseUrl ?? '';
  }

  /* ============================================================
                          CATALOGUE
  ============================================================ */

  /**
   * Full service catalogue for a provider, cached for CATALOGUE_TTL_MS.
   * Pass `force` to bypass the cache (used by the admin sync endpoint).
   */
  async services(
    provider: BoostingProviderId,
    force = false,
  ): Promise<PanelService[]> {
    const cached = this.catalogueCache.get(provider);

    if (!force && cached && Date.now() - cached.at < CATALOGUE_TTL_MS) {
      return cached.services;
    }

    const services = await this.client(provider).services();

    this.catalogueCache.set(provider, { at: Date.now(), services });

    return services;
  }

  /** Drop a cached catalogue so the next read hits the panel again. */
  invalidateCatalogue(provider: BoostingProviderId): void {
    this.catalogueCache.delete(provider);
  }

  /* ============================================================
                            BALANCE
  ============================================================ */

  async balance(provider: BoostingProviderId): Promise<PerfectPanelBalance> {
    return this.client(provider).balance();
  }

  /** Balance for every provider, tolerating individual failures. */
  async allBalances(): Promise<
    Array<{
      provider: BoostingProviderId;
      configured: boolean;
      baseUrl: string;
      balance?: string;
      currency?: string;
      error?: string;
    }>
  > {
    return Promise.all(
      BOOSTING_PROVIDER_IDS.map(async (provider) => {
        const runtime = this.providers.get(provider);

        if (!runtime?.configured) {
          return {
            provider,
            configured: false,
            baseUrl: runtime?.baseUrl ?? '',
            error: 'API key not configured',
          };
        }

        try {
          const result = await this.balance(provider);

          return {
            provider,
            configured: true,
            baseUrl: runtime.baseUrl,
            balance: result.balance,
            currency: result.currency,
          };
        } catch (error) {
          return {
            provider,
            configured: true,
            baseUrl: runtime.baseUrl,
            error:
              error instanceof Error ? error.message : 'Balance check failed',
          };
        }
      }),
    );
  }
}
