import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';

import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { PerfectPanelService } from '../providers/perfectpanel/perfectpanel.service';
import {
  BOOSTING_PROVIDER_IDS,
  BOOSTING_PROVIDER_LABELS,
  BoostingProviderId,
  PerfectPanelAddOrderParams,
  PerfectPanelService as PanelService,
} from '../providers/perfectpanel/perfectpanel.types';

import { CreateBoostingOrderDto } from './dto/create-boosting-order.dto';
import {
  BoostingOrdersQueryDto,
  QuoteBoostingOrderDto,
} from './dto/boosting-query.dto';
import {
  UpdateBoostingSettingDto,
  UpdateServiceMarkupDto,
} from './dto/boosting-setting.dto';

/* ============================================================
                        ORDER STATUS ENUM
  ============================================================ */

/**
 * Mirrors the `BoostingOrderStatus` enum in schema.prisma.
 *
 * Declared locally rather than imported from `@prisma/client` so this file
 * still compiles when the generated client is momentarily out of date (for
 * example right after a schema change, before `prisma generate` has run).
 * The values are plain string literals, so they remain assignable to the
 * Prisma-generated enum type.
 */
export const BoostingOrderStatus = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  PARTIAL: 'PARTIAL',
  CANCELED: 'CANCELED',
  FAILED: 'FAILED',
} as const;

export type BoostingOrderStatus =
  (typeof BoostingOrderStatus)[keyof typeof BoostingOrderStatus];

const LIVE_CATALOGUE_SYNC_TTL_MS = 5 * 60 * 1000;
const CATALOGUE_UPSERT_BATCH_SIZE = 25;

/* ============================================================
                        SERVICE-TYPE HELPERS
  ============================================================ */

/** Service types whose billable quantity comes from a comment list. */
function isCustomComments(type: string): boolean {
  const t = type.toLowerCase();

  return t.includes('custom comments') && !t.includes('package');
}

/** Service types that never take a numeric `quantity` parameter. */
function isQuantityless(type: string): boolean {
  const t = type.toLowerCase();

  return (
    t === 'package' ||
    t === 'subscriptions' ||
    t === 'poll' ||
    t.includes('custom comments')
  );
}

/** Count non-empty lines in a multi-line textarea payload. */
function countLines(value?: string | null): number {
  if (!value) return 0;

  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean).length;
}

@Injectable()
export class BoostingService {
  private readonly logger = new Logger(BoostingService.name);
  private readonly catalogueSyncedAt = new Map<BoostingProviderId, number>();
  private readonly catalogueSyncInFlight = new Map<
    BoostingProviderId,
    Promise<void>
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly panels: PerfectPanelService,
    private readonly config: ConfigService,
  ) {}

  /* ============================================================
                          PRICING CONFIG
  ============================================================ */

  private get usdToNgn(): number {
    return Number(this.config.get<string>('USD_TO_NGN') ?? 1650);
  }

  private get defaultMarkupPercent(): number {
    return Number(this.config.get<string>('BOOSTING_MARKUP_PERCENT') ?? 25);
  }

  /** Minimum charge in NGN, so tiny orders still cover payment overhead. */
  private get minChargeNgn(): number {
    return Number(this.config.get<string>('BOOSTING_MIN_CHARGE_NGN') ?? 50);
  }

  /**
   * Price a service for a given quantity.
   *
   * PerfectPanel `rate` is USD per 1000 units, therefore:
   *   costUsd    = rate / 1000 * quantity
   *   sellingNgn = ceil(costUsd * USD_TO_NGN * (1 + markup/100))
   *
   * A per-service markup overrides the provider-level markup when set.
   */
  private price(
    service: { rateUsd: unknown; markupPercent?: number | null },
    quantity: number,
    providerMarkupPercent: number,
  ): {
    costUsd: number;
    priceNgn: number;
    markupPercent: number;
    unitPriceNgn: number;
    pricePer1000Ngn: number;
  } {
    const rate = Number(service.rateUsd);
    const costUsd = (rate / 1000) * quantity;

    const markupPercent =
      service.markupPercent === null || service.markupPercent === undefined
        ? providerMarkupPercent
        : Number(service.markupPercent);

    const factor = this.usdToNgn * (1 + markupPercent / 100);
    const raw = costUsd * factor;

    // `rate` is USD per 1000 units, so the per-unit price is rate/1000.
    const perUnit = (rate / 1000) * factor;
    const per1000 = rate * factor;

    return {
      costUsd: Number(costUsd.toFixed(6)),
      priceNgn: Math.max(Math.ceil(raw), this.minChargeNgn),
      markupPercent,
      unitPriceNgn: Number(perUnit.toFixed(2)),
      pricePer1000Ngn: Math.max(Math.ceil(per1000), 1),
    };
  }

  /** Wallet amounts are whole NGN in this codebase. */
  private roundNgn(value: number): number {
    return Math.max(Math.round(value), 1);
  }

  /* ============================================================
                      PROVIDER SETTINGS
  ============================================================ */

  /** Read (and lazily create) the admin settings row for a provider. */
  private async settingFor(provider: BoostingProviderId) {
    const existing = await this.prisma.boostingProviderSetting.findUnique({
      where: { provider },
    });

    if (existing) return existing;

    return this.prisma.boostingProviderSetting.create({
      data: {
        provider,
        enabled: true,
        markupPercent: this.defaultMarkupPercent,
      },
    });
  }

  /** Assert the provider is configured in env and enabled by an admin. */
  private async assertProviderUsable(provider: BoostingProviderId) {
    if (!this.panels.isConfigured(provider)) {
      throw new ServiceUnavailableException(
        `${BOOSTING_PROVIDER_LABELS[provider]} is not configured on this server.`,
      );
    }

    const setting = await this.settingFor(provider);

    if (!setting.enabled) {
      throw new BadRequestException(
        `${BOOSTING_PROVIDER_LABELS[provider]} is currently disabled.`,
      );
    }

    return setting;
  }

  /* ============================================================
                        PROVIDER DIRECTORY
  ============================================================ */

  /** Providers available to the frontend, with markup and availability. */
  async providers() {
    const settings = await Promise.all(
      BOOSTING_PROVIDER_IDS.map((provider) => this.settingFor(provider)),
    );

    return BOOSTING_PROVIDER_IDS.map((provider, index) => ({
      id: provider,
      label: BOOSTING_PROVIDER_LABELS[provider],
      configured: this.panels.isConfigured(provider),
      enabled: settings[index].enabled,
      markupPercent: settings[index].markupPercent,
    }));
  }

  /* ============================================================
                          CATALOGUE
  ============================================================ */

  /**
   * Categories for a provider, derived from the synced catalogue.
   *
   * When the catalogue has never been synced the panel is read live, so the
   * storefront works before an admin has run a sync.
   */
  async categories(provider: BoostingProviderId): Promise<
    {
      category: string;
      count: number;
      fromRateUsd: number;
      fromPriceNgn: number;
    }[]
  > {
    const grouped = await this.prisma.boostingService.groupBy({
      by: ['category'],
      where: { provider, active: true },
      _count: { _all: true },
      _min: { rateUsd: true },
    });

    if (grouped.length === 0) {
      await this.syncCatalogue(provider, { silent: true });

      return this.categories(provider);
    }

    const setting = await this.settingFor(provider);

    return grouped
      .map((row) => {
        const fromRate = Number(row._min.rateUsd ?? 0);
        const fromPrice = Math.max(
          Math.ceil(
            fromRate * this.usdToNgn * (1 + setting.markupPercent / 100),
          ),
          this.minChargeNgn,
        );

        return {
          category: row.category,
          count: row._count._all,
          fromRateUsd: fromRate,
          fromPriceNgn: fromPrice,
        };
      })
      .sort((a, b) => a.category.localeCompare(b.category));
  }

  /**
   * Services for a provider, filtered by category and/or free-text search.
   * Prices come back already converted to NGN with markup applied.
   */
  async services(
    provider: BoostingProviderId,
    options: { category?: string; search?: string; live?: boolean } = {},
  ) {
    if (!this.panels.isConfigured(provider)) {
      throw new ServiceUnavailableException(
        `${BOOSTING_PROVIDER_LABELS[provider]} is not configured on this server.`,
      );
    }

    const setting = await this.settingFor(provider);

    const where = {
      provider,
      active: true,
      ...(options.category ? { category: options.category } : {}),
      ...(options.search
        ? {
            OR: [
              {
                name: {
                  contains: options.search,
                  mode: 'insensitive' as const,
                },
              },
              {
                category: {
                  contains: options.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    // Refresh before reading, but coalesce concurrent requests and reuse a
    // successful sync briefly so opening the page never starts duplicate pulls.
    if (options.live) await this.refreshCatalogueForListing(provider);

    let rows = await this.prisma.boostingService.findMany({
      where,
      orderBy: [{ category: 'asc' }, { rateUsd: 'asc' }],
    });

    if (rows.length === 0 && !options.live) {
      await this.syncCatalogue(provider);
      rows = await this.prisma.boostingService.findMany({
        where,
        orderBy: [{ category: 'asc' }, { rateUsd: 'asc' }],
      });
    }

    return rows.map((row) => {
      const priced = this.price(
        row,
        Math.max(row.min, 1),
        setting.markupPercent,
      );

      return {
        id: row.serviceId,
        name: row.name,
        type: row.type,
        category: row.category,
        min: row.min,
        max: row.max,
        refill: row.refill,
        cancel: row.cancel,
        dripfeed: row.dripfeed,
        requiresQuantity: !isQuantityless(row.type),
        requiresComments: isCustomComments(row.type),
        rateUsd: Number(row.rateUsd),
        unitPriceNgn: priced.unitPriceNgn,
        pricePer1000Ngn: priced.pricePer1000Ngn,
        minPriceNgn: priced.priceNgn,
        markupPercent: priced.markupPercent,
      };
    });
  }

  /**
   * Refresh the provider catalogue when a listing requests live data. Syncs
   * are shared across concurrent requests and repeated at most every five
   * minutes per provider per server instance.
   */
  private async refreshCatalogueForListing(
    provider: BoostingProviderId,
  ): Promise<void> {
    const lastSync = this.catalogueSyncedAt.get(provider) ?? 0;
    if (Date.now() - lastSync < LIVE_CATALOGUE_SYNC_TTL_MS) return;

    const inFlight = this.catalogueSyncInFlight.get(provider);
    if (inFlight) {
      await inFlight;
      return;
    }

    this.logger.log(`[${provider}] live catalogue listing refresh started.`);
    const sync = this.syncCatalogue(provider).then(() => undefined);
    this.catalogueSyncInFlight.set(provider, sync);

    try {
      await sync;
    } finally {
      if (this.catalogueSyncInFlight.get(provider) === sync) {
        this.catalogueSyncInFlight.delete(provider);
      }
    }
  }

  /* ============================================================
                        CATALOGUE SYNC
  ============================================================ */

  /**
   * Pull the panel catalogue and upsert it into BoostingService.
   *
   * Services that disappear from the panel are deactivated rather than
   * deleted, so historical orders keep their names and admins keep any
   * per-service markup they had configured.
   */
  async syncCatalogue(
    provider: BoostingProviderId,
    options: { silent?: boolean } = {},
  ) {
    if (!this.panels.isConfigured(provider)) {
      if (options.silent) return { provider, synced: 0, skipped: true };

      throw new ServiceUnavailableException(
        `${BOOSTING_PROVIDER_LABELS[provider]} is not configured on this server.`,
      );
    }

    let catalogue: PanelService[];

    try {
      catalogue = await this.panels.services(provider, true);
    } catch (error) {
      if (options.silent) {
        this.logger.warn(
          `Silent catalogue sync failed for ${provider}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );

        return { provider, synced: 0, failed: true };
      }

      throw error;
    }

    if (!Array.isArray(catalogue) || catalogue.length === 0) {
      throw new BadGatewayException(
        `${provider} returned an empty service catalogue; existing services were left unchanged.`,
      );
    }

    const normalizedById = new Map<
      number,
      {
        serviceId: number;
        name: string;
        type: string;
        category: string;
        rateUsd: string;
        min: number;
        max: number;
        refill: boolean;
        cancel: boolean;
        dripfeed: boolean;
      }
    >();

    for (const item of catalogue) {
      const serviceId = Number(item.service);
      const rate = Number(item.rate);

      if (!Number.isFinite(serviceId) || !Number.isFinite(rate)) continue;

      normalizedById.set(serviceId, {
        serviceId,
        name: String(item.name ?? `Service ${serviceId}`).slice(0, 300),
        type: String(item.type ?? 'Default').slice(0, 100),
        category: String(item.category ?? 'Uncategorised').slice(0, 200),
        rateUsd: String(rate),
        min: Math.max(Number(item.min) || 1, 1),
        max: Math.max(Number(item.max) || 1, 1),
        refill: Boolean(item.refill),
        cancel: Boolean(item.cancel),
        dripfeed: Boolean(item.dripfeed),
      });
    }

    const validServices = [...normalizedById.values()];
    const seen = validServices.map((service) => service.serviceId);

    if (validServices.length === 0) {
      throw new BadGatewayException(
        `${provider} returned no usable services; existing services were left unchanged.`,
      );
    }

    const existingRows = await this.prisma.boostingService.findMany({
      where: { provider, serviceId: { in: seen } },
      select: { serviceId: true },
    });
    const existingIds = new Set(existingRows.map((row) => row.serviceId));
    const syncedAt = new Date();

    for (
      let offset = 0;
      offset < validServices.length;
      offset += CATALOGUE_UPSERT_BATCH_SIZE
    ) {
      const batch = validServices.slice(offset, offset + CATALOGUE_UPSERT_BATCH_SIZE);

      await Promise.all(
        batch.map((data) =>
          this.prisma.boostingService.upsert({
            where: { provider_serviceId: { provider, serviceId: data.serviceId } },
            create: { provider, ...data, active: true, syncedAt },
            update: { ...data, active: true, syncedAt },
          }),
        ),
      );
    }

    const created = validServices.filter(
      (service) => !existingIds.has(service.serviceId),
    ).length;
    const updated = validServices.length - created;

    // Deactivate anything the panel no longer lists, but never retire the
    // whole catalogue if the provider unexpectedly returns no usable entries.
    const deactivated = await this.prisma.boostingService.updateMany({
      where: {
        provider,
        active: true,
        serviceId: { notIn: seen },
      },
      data: { active: false },
    });

    this.panels.invalidateCatalogue(provider);
    this.catalogueSyncedAt.set(provider, Date.now());

    this.logger.log(
      `[${provider}] catalogue synced — ${seen.length} services ` +
        `(${created} new, ${updated} refreshed, ${deactivated.count} retired).`,
    );

    return {
      provider,
      synced: seen.length,
      created,
      updated,
      deactivated: deactivated.count,
    };
  }

  /* ============================================================
                      SERVICE RESOLUTION
  ============================================================ */

  /** Load a service from the synced catalogue, syncing once if missing. */
  private async resolveService(
    provider: BoostingProviderId,
    serviceId: number,
  ) {
    let service = await this.prisma.boostingService.findUnique({
      where: { provider_serviceId: { provider, serviceId } },
    });

    if (!service) {
      await this.syncCatalogue(provider, { silent: true });

      service = await this.prisma.boostingService.findUnique({
        where: { provider_serviceId: { provider, serviceId } },
      });
    }

    if (!service || !service.active) {
      throw new BadRequestException(
        'That service is no longer available. Please pick another one.',
      );
    }

    return service;
  }

  /**
   * Work out how many units to bill and validate the request against the
   * service's min/max bounds.
   */
  private billableQuantity(
    service: { type: string; min: number; max: number },
    dto: { quantity?: number; comments?: string },
  ): number {
    let quantity: number;

    if (isCustomComments(service.type)) {
      quantity = countLines(dto.comments);

      if (quantity === 0) {
        throw new BadRequestException(
          'This service requires a comments list (one comment per line).',
        );
      }
    } else if (isQuantityless(service.type)) {
      quantity = dto.quantity ?? service.min;
    } else {
      if (!dto.quantity) {
        throw new BadRequestException(
          'A quantity is required for this service.',
        );
      }

      quantity = dto.quantity;
    }

    if (quantity < service.min) {
      throw new BadRequestException(
        `Minimum quantity for this service is ${service.min}.`,
      );
    }

    if (quantity > service.max) {
      throw new BadRequestException(
        `Maximum quantity for this service is ${service.max}.`,
      );
    }

    return quantity;
  }

  /* ============================================================
                            QUOTE
  ============================================================ */

  /** Price an order without placing it — used by the order form. */
  async quote(dto: QuoteBoostingOrderDto) {
    const setting = await this.settingFor(dto.provider);
    const service = await this.resolveService(dto.provider, dto.serviceId);
    const quantity = this.billableQuantity(service, dto);
    const priced = this.price(service, quantity, setting.markupPercent);

    return {
      provider: dto.provider,
      serviceId: service.serviceId,
      serviceName: service.name,
      type: service.type,
      quantity,
      min: service.min,
      max: service.max,
      costUsd: priced.costUsd,
      markupPercent: priced.markupPercent,
      unitPriceNgn: priced.unitPriceNgn,
      pricePer1000Ngn: priced.pricePer1000Ngn,
      priceNgn: priced.priceNgn,
    };
  }

  /* ============================================================
                      PROVIDER PARAM MAPPING
  ============================================================ */

  /** Translate the DTO into the exact params `action=add` expects. */
  private buildAddParams(
    service: { serviceId: number; type: string },
    dto: CreateBoostingOrderDto,
    quantity: number,
  ): PerfectPanelAddOrderParams {
    const params: PerfectPanelAddOrderParams = {
      service: service.serviceId,
      link: dto.link.trim(),
    };

    if (isCustomComments(service.type)) {
      params.comments = (dto.comments ?? '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .join('\n');
    } else if (!isQuantityless(service.type)) {
      params.quantity = quantity;
    } else if (dto.quantity) {
      params.quantity = dto.quantity;
    }

    // Optional type-specific extras — only forwarded when supplied.
    if (dto.usernames) params.usernames = dto.usernames;
    if (dto.hashtags) params.hashtags = dto.hashtags;
    if (dto.hashtag) params.hashtag = dto.hashtag;
    if (dto.username) params.username = dto.username;
    if (dto.media) params.media = dto.media;
    if (dto.keywords) params.keywords = dto.keywords;
    if (dto.groups) params.groups = dto.groups;
    if (dto.runs) params.runs = dto.runs;
    if (dto.interval) params.interval = dto.interval;
    if (dto.answerNumber) params.answer_number = dto.answerNumber;
    if (dto.country) params.country = dto.country;
    if (dto.device) params.device = dto.device;
    if (dto.typeOfTraffic) params.type_of_traffic = dto.typeOfTraffic;
    if (dto.googleKeyword) params.google_keyword = dto.googleKeyword;
    if (dto.referringUrl) params.referring_url = dto.referringUrl;
    if (dto.delay) params.delay = dto.delay;
    if (dto.expiry) params.expiry = dto.expiry;
    if (dto.min) params.min = dto.min;
    if (dto.max) params.max = dto.max;
    if (dto.posts) params.posts = dto.posts;
    if (dto.oldPosts) params.old_posts = dto.oldPosts;

    return params;
  }

  /* ============================================================
                          PLACE ORDER
  ============================================================ */

  /**
   * Place a boosting order.
   *
   * Order of operations (mirrors the virtual-number marketplace):
   *   1. validate provider + service + quantity
   *   2. claim an idempotency key (PurchaseRequest)
   *   3. debit the wallet
   *   4. call the panel
   *   5. persist the order
   * Any failure after the debit refunds the wallet, so a user can never be
   * charged for an order the panel did not accept.
   */
  async createOrder(
    userId: string,
    dto: CreateBoostingOrderDto,
    idempotencyKey: string,
  ) {
    if (!/^[A-Za-z0-9._:-]{16,128}$/.test(idempotencyKey)) {
      throw new BadRequestException(
        'A valid Idempotency-Key header is required.',
      );
    }

    const setting = await this.assertProviderUsable(dto.provider);
    const service = await this.resolveService(dto.provider, dto.serviceId);
    const quantity = this.billableQuantity(service, dto);
    const priced = this.price(service, quantity, setting.markupPercent);
    const chargeNgn = this.roundNgn(priced.priceNgn);

    if (!Number.isFinite(chargeNgn) || chargeNgn <= 0) {
      throw new BadRequestException('The calculated price is invalid.');
    }

    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify({
          provider: dto.provider,
          serviceId: dto.serviceId,
          link: dto.link.trim(),
          quantity,
          comments: dto.comments ?? null,
        }),
      )
      .digest('hex');

    let requestId: string;

    try {
      const request = await this.prisma.purchaseRequest.create({
        data: {
          userId,
          idempotencyKey,
          requestFingerprint: fingerprint,
          status: 'PROCESSING',
        },
      });

      requestId = request.id;
    } catch (error: any) {
      if (error?.code !== 'P2002') throw error;

      const previous = await this.prisma.purchaseRequest.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
      });

      if (!previous) throw error;

      if (previous.requestFingerprint !== fingerprint) {
        throw new ConflictException(
          'This idempotency key was already used for a different order.',
        );
      }

      if (previous.status === 'COMPLETED' && previous.response) {
        return previous.response as Record<string, unknown>;
      }

      throw new ConflictException(
        previous.status === 'PROCESSING'
          ? 'This order is already being processed. Check your orders before retrying.'
          : 'This order attempt already failed. Start a new order.',
      );
    }

    let debited = false;

    try {
      await this.wallet.debitWallet(
        userId,
        chargeNgn,
        `Boosting order — ${service.name}`.slice(0, 180),
        `boosting-order:${requestId}`,
      );

      debited = true;

      const params = this.buildAddParams(service, dto, quantity);
      const placed = await this.panels.client(dto.provider).addOrder(params);

      if (!placed?.order) {
        throw new BadGatewayException(
          'The provider did not return an order ID.',
        );
      }

      const order = await this.prisma.boostingOrder.create({
        data: {
          userId,
          provider: dto.provider,
          serviceId: service.serviceId,
          serviceName: service.name,
          category: service.category,
          serviceType: service.type,
          link: dto.link.trim(),
          quantity,
          providerOrderId: String(placed.order),
          providerCostUsd: String(priced.costUsd),
          sellingPriceNgn: String(chargeNgn),
          status: BoostingOrderStatus.PENDING,
          providerStatus: 'Pending',
          currency: 'USD',
          lastSyncedAt: new Date(),
        },
      });

      const result = {
        success: true,
        message: 'Order placed successfully.',
        order,
        chargeUsd: priced.costUsd,
        chargedNgn: chargeNgn,
      };

      await this.prisma.purchaseRequest.update({
        where: { id: requestId },
        data: {
          status: 'COMPLETED',
          response: JSON.parse(JSON.stringify(result)),
        },
      });

      return result;
    } catch (error) {
      let refundFailed = false;

      if (debited) {
        try {
          await this.wallet.creditWallet(
            userId,
            chargeNgn,
            `Refund — boosting order failed (${service.name})`.slice(0, 180),
            `boosting-refund:${requestId}`,
          );
        } catch (refundError) {
          refundFailed = true;

          this.logger.error(
            `Boosting refund failed for request ${requestId}: ${
              refundError instanceof Error ? refundError.message : 'unknown'
            }`,
          );
        }
      }

      await this.prisma.purchaseRequest.update({
        where: { id: requestId },
        data: { status: 'FAILED' },
      });

      if (refundFailed) {
        throw new BadGatewayException(
          'The order failed and the automatic refund could not be confirmed. Contact support with your order time.',
        );
      }

      throw error;
    }
  }

  /* ============================================================
                          ORDER READS
  ============================================================ */

  async getUserOrders(userId: string, query: BoostingOrdersQueryDto = {}) {
    return this.prisma.boostingOrder.findMany({
      where: {
        userId,
        ...(query.provider ? { provider: query.provider } : {}),
        ...(query.status
          ? { status: query.status as BoostingOrderStatus }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  private async findOrder(userId: string, orderId: string) {
    const order = await this.prisma.boostingOrder.findFirst({
      where: { id: orderId, userId },
    });

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return order;
  }

  async getOrder(userId: string, orderId: string) {
    return this.findOrder(userId, orderId);
  }

  /* ============================================================
                        STATUS MAPPING
  ============================================================ */

  /** Map the panel's free-text status onto our enum. */
  private mapStatus(raw?: string): BoostingOrderStatus {
    const status = (raw ?? '').trim().toLowerCase();

    if (status === 'completed') return BoostingOrderStatus.COMPLETED;
    if (status === 'partial') return BoostingOrderStatus.PARTIAL;
    if (status === 'processing') return BoostingOrderStatus.PROCESSING;
    if (status === 'in progress' || status === 'inprogress') {
      return BoostingOrderStatus.IN_PROGRESS;
    }
    if (status === 'pending') return BoostingOrderStatus.PENDING;
    if (status === 'canceled' || status === 'cancelled') {
      return BoostingOrderStatus.CANCELED;
    }
    if (status === 'refunded') return BoostingOrderStatus.CANCELED;
    if (status === 'fail' || status === 'failed') {
      return BoostingOrderStatus.FAILED;
    }

    this.logger.warn(`Unmapped panel status "${raw}" — defaulting to PENDING.`);

    return BoostingOrderStatus.PENDING;
  }

  /* ============================================================
                          SYNC ORDER
  ============================================================ */

  /**
   * Refresh one order from the panel and persist the new state.
   *
   * A cancelled order is refunded exactly once (guarded by `refundedAt`), so
   * repeated syncs can never double-credit a wallet.
   */
  async syncOrder(userId: string, orderId: string) {
    const order = await this.findOrder(userId, orderId);

    if (!order.providerOrderId) {
      throw new BadRequestException('This order has no provider reference yet.');
    }

    const remote = await this.panels
      .client(order.provider as BoostingProviderId)
      .orderStatus(order.providerOrderId);

    const status = this.mapStatus(remote.status);

    const shouldRefund =
      status === BoostingOrderStatus.CANCELED && order.refundedAt === null;

    const update = {
      status,
      providerStatus: remote.status ?? null,
      startCount: this.toInt(remote.start_count),
      remains: this.toInt(remote.remains),
      chargeUsd: remote.charge ? String(Number(remote.charge)) : null,
      currency: remote.currency ?? order.currency,
      lastSyncedAt: new Date(),
    };

    if (shouldRefund) {
      await this.prisma.$transaction(async (tx) => {
        await this.wallet.creditWallet(
          userId,
          Number(order.sellingPriceNgn),
          `Refund — cancelled boosting order (${order.serviceName})`.slice(
            0,
            180,
          ),
          `boosting-cancel-refund:${order.id}`,
          tx,
        );

        await tx.boostingOrder.update({
          where: { id: order.id },
          data: { ...update, refundedAt: new Date() },
        });
      });

      this.logger.log(
        `Refunded boosting order ${order.id} — ₦${order.sellingPriceNgn} returned to ${userId}.`,
      );
    } else {
      await this.prisma.boostingOrder.update({
        where: { id: order.id },
        data: update,
      });
    }

    return { ...remote, mappedStatus: status, refunded: shouldRefund };
  }

  private toInt(value?: string | number | null): number | null {
    if (value === undefined || value === null || value === '') return null;

    const parsed = Number(value);

    return Number.isFinite(parsed) ? Math.trunc(parsed) : null;
  }

  /* ============================================================
                            REFILL
  ============================================================ */

  async refill(userId: string, orderId: string) {
    const order = await this.findOrder(userId, orderId);

    if (!order.providerOrderId) {
      throw new BadRequestException('This order has no provider reference yet.');
    }

    const service = await this.prisma.boostingService.findUnique({
      where: {
        provider_serviceId: {
          provider: order.provider,
          serviceId: order.serviceId,
        },
      },
    });

    if (service && !service.refill) {
      throw new BadRequestException('Refill is not available for this service.');
    }

    if (
      order.status !== BoostingOrderStatus.COMPLETED &&
      order.status !== BoostingOrderStatus.PARTIAL
    ) {
      throw new BadRequestException(
        'Only completed or partially delivered orders can be refilled.',
      );
    }

    const result = await this.panels
      .client(order.provider as BoostingProviderId)
      .refill(order.providerOrderId);

    await this.prisma.boostingOrder.update({
      where: { id: order.id },
      data: {
        refillId: result.refill ? String(result.refill) : order.refillId,
        refillStatus: 'Requested',
      },
    });

    return {
      success: true,
      refillId: result.refill ?? null,
      message: 'Refill requested.',
    };
  }

  /* ============================================================
                            CANCEL
  ============================================================ */

  async cancel(userId: string, orderId: string) {
    const order = await this.findOrder(userId, orderId);

    if (!order.providerOrderId) {
      throw new BadRequestException('This order has no provider reference yet.');
    }

    if (
      order.status === BoostingOrderStatus.CANCELED ||
      order.status === BoostingOrderStatus.COMPLETED
    ) {
      throw new BadRequestException('Order has already been processed.');
    }

    const results = await this.panels
      .client(order.provider as BoostingProviderId)
      .cancel([order.providerOrderId]);

    const entry = results.find(
      (item) => String(item.order) === String(order.providerOrderId),
    );

    const accepted =
      entry !== undefined && typeof entry.cancel === 'number' && entry.cancel > 0;

    if (!accepted) {
      const reason =
        entry && typeof entry.cancel === 'object' && entry.cancel !== null
          ? entry.cancel.error
          : 'The provider did not accept the cancellation.';

      throw new BadRequestException(reason);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.boostingOrder.update({
        where: { id: order.id },
        data: {
          status: BoostingOrderStatus.CANCELED,
          providerStatus: 'Canceled',
          refundedAt: order.refundedAt ?? new Date(),
          lastSyncedAt: new Date(),
        },
      });

      if (order.refundedAt === null) {
        await this.wallet.creditWallet(
          userId,
          Number(order.sellingPriceNgn),
          `Refund — cancelled boosting order (${order.serviceName})`.slice(
            0,
            180,
          ),
          `boosting-cancel-refund:${order.id}`,
          tx,
        );
      }
    });

    return {
      success: true,
      status: BoostingOrderStatus.CANCELED,
      refunded: order.refundedAt === null,
    };
  }

  /* ============================================================
                        ADMIN OPERATIONS
  ============================================================ */

  /** All provider settings plus live panel balances. */
  async adminOverview() {
    const settings = await Promise.all(
      BOOSTING_PROVIDER_IDS.map((provider) => this.settingFor(provider)),
    );

    const balances = await this.panels.allBalances();

    const counts = await this.prisma.boostingService.groupBy({
      by: ['provider'],
      where: { active: true },
      _count: { _all: true },
    });

    const orderCounts = await this.prisma.boostingOrder.groupBy({
      by: ['provider', 'status'],
      _count: { _all: true },
    });

    return {
      providers: BOOSTING_PROVIDER_IDS.map((provider, index) => ({
        provider,
        label: BOOSTING_PROVIDER_LABELS[provider],
        enabled: settings[index].enabled,
        markupPercent: settings[index].markupPercent,
        configured: this.panels.isConfigured(provider),
        baseUrl: this.panels.baseUrl(provider),
        balance: balances[index]?.balance ?? null,
        currency: balances[index]?.currency ?? null,
        balanceError: balances[index]?.error ?? null,
        activeServices:
          counts.find((row) => row.provider === provider)?._count._all ?? 0,
        orders: orderCounts
          .filter((row) => row.provider === provider)
          .reduce((sum, row) => sum + row._count._all, 0),
      })),
      usdToNgn: this.usdToNgn,
      defaultMarkupPercent: this.defaultMarkupPercent,
      minChargeNgn: this.minChargeNgn,
    };
  }

  async updateSetting(dto: UpdateBoostingSettingDto) {
    await this.settingFor(dto.provider);

    return this.prisma.boostingProviderSetting.update({
      where: { provider: dto.provider },
      data: {
        ...(dto.enabled === undefined ? {} : { enabled: dto.enabled }),
        ...(dto.markupPercent === undefined
          ? {}
          : { markupPercent: dto.markupPercent }),
      },
    });
  }

  async updateServiceMarkup(
    provider: BoostingProviderId,
    serviceId: number,
    dto: UpdateServiceMarkupDto,
  ) {
    const service = await this.prisma.boostingService.findUnique({
      where: { provider_serviceId: { provider, serviceId } },
    });

    if (!service) {
      throw new NotFoundException('Service not found in the catalogue.');
    }

    return this.prisma.boostingService.update({
      where: { provider_serviceId: { provider, serviceId } },
      data: {
        ...(dto.markupPercent === undefined
          ? {}
          : { markupPercent: dto.markupPercent }),
        ...(dto.active === undefined ? {} : { active: dto.active }),
      },
    });
  }

  /** Recent orders across all users, for the admin table. */
  async adminOrders(
    provider?: BoostingProviderId,
    take = 100,
    statuses?: BoostingOrderStatus[],
    search?: string,
  ) {
    const term = (search ?? '').trim();

    return this.prisma.boostingOrder.findMany({
      where: {
        ...(provider ? { provider } : {}),
        ...(statuses && statuses.length > 0 ? { status: { in: statuses } } : {}),
        ...(term
          ? {
              OR: [
                { id: { contains: term, mode: 'insensitive' as const } },
                { providerOrderId: { contains: term, mode: 'insensitive' as const } },
                { link: { contains: term, mode: 'insensitive' as const } },
                { serviceName: { contains: term, mode: 'insensitive' as const } },
                { user: { email: { contains: term, mode: 'insensitive' as const } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(take, 1), 500),
      include: {
        user: { select: { id: true, email: true, name: true } },
      },
    });
  }

  /** Counts per status, for the admin order tabs. */
  async adminOrderCounts() {
    const grouped = await this.prisma.boostingOrder.groupBy({
      by: ['status'],
      _count: { _all: true },
    });

    const counts: Record<string, number> = {};

    for (const row of grouped) {
      counts[row.status as string] = row._count._all;
    }

    return counts;
  }
}
