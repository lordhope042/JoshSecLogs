import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { RateLimit } from '../common/decorators/rate-limit.decorator';

import { BoostingService } from './boosting.service';
import { CreateBoostingOrderDto } from './dto/create-boosting-order.dto';
import {
  BoostingCatalogueQueryDto,
  BoostingOrdersQueryDto,
  QuoteBoostingOrderDto,
} from './dto/boosting-query.dto';
import {
  BOOSTING_PROVIDER_IDS,
  BoostingProviderId,
} from '../providers/perfectpanel/perfectpanel.types';

/**
 * Pull the authenticated user's id out of the request.
 *
 * The JWT strategy in this codebase has been written a few different ways over
 * time (`sub`, `userId`, `id`), so we accept any of them rather than hard-coding
 * one and break  ing on a payload shape change.
 */
function userIdOf(req: Request): string {
  const user = (req as any)?.user ?? {};

  return user.userId ?? user.id ?? user.sub;
}

@Controller('boosting')
@UseGuards(JwtAuthGuard)
export class BoostingController {
  constructor(private readonly boosting: BoostingService) {}

  /* ---------------------------------------------------------- */
  /*                        CATALOGUE                           */
  /* ---------------------------------------------------------- */

  /** Which panels are live and switched on, with their current markup. */
  @Get('providers')
  providers() {
    return this.boosting.providers();
  }

  /** Category list for the left-hand filter rail. */
  @Get('categories')
  @UseGuards(RateLimitGuard)
  @RateLimit(60, 60_000)
  categories(@Query('provider') provider: string) {
    return this.boosting.categories(this.providerOrThrow(provider));
  }

  /** The service grid. `live=true` reads the panel instead of the mirror. */
  @Get('services')
  @UseGuards(RateLimitGuard)
  @RateLimit(60, 60_000)
  services(@Query() query: BoostingCatalogueQueryDto) {
    return this.boosting.services(query.provider, {
      category: query.category,
      search: query.search,
      live: query.live === 'true' || query.live === '1',
    });
  }

  /* ---------------------------------------------------------- */
  /*                          QUOTE                             */
  /* ---------------------------------------------------------- */

  /** Price preview for the order form — never places an order. */
  @Post('quote')
  @UseGuards(RateLimitGuard)
  @RateLimit(120, 60_000)
  quote(@Body() dto: QuoteBoostingOrderDto) {
    return this.boosting.quote(dto);
  }

  /* ---------------------------------------------------------- */
  /*                          ORDERS                            */
  /* ---------------------------------------------------------- */

  /**
   * Place an order. Requires an `Idempotency-Key` header so a double-click or
   * a network retry can never charge the wallet twice.
   */
  @Post('orders')
  @UseGuards(RateLimitGuard)
  @RateLimit(8, 60_000)
  createOrder(
    @Req() req: Request,
    @Body() dto: CreateBoostingOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.boosting.createOrder(
      userIdOf(req),
      dto,
      (idempotencyKey ?? '').trim(),
    );
  }

  /** The signed-in user's order history. */
  @Get('orders')
  orders(@Req() req: Request, @Query() query: BoostingOrdersQueryDto) {
    return this.boosting.getUserOrders(userIdOf(req), query);
  }

  /** One order. */
  @Get('orders/:id')
  order(@Req() req: Request, @Param('id') id: string) {
    return this.boosting.getOrder(userIdOf(req), id);
  }

  /**
   * Pull the latest status from the panel. Also refunds automatically if the
   * panel reports the order as cancelled.
   */
  @Post('orders/:id/sync')
  @UseGuards(RateLimitGuard)
  @RateLimit(60, 60_000)
  sync(@Req() req: Request, @Param('id') id: string) {
    return this.boosting.syncOrder(userIdOf(req), id);
  }

  /** Convenience alias so the UI can `GET` a refresh. */
  @Get('orders/:id/sync')
  @UseGuards(RateLimitGuard)
  @RateLimit(60, 60_000)
  syncViaGet(@Req() req: Request, @Param('id') id: string) {
    return this.boosting.syncOrder(userIdOf(req), id);
  }

  /** Request a refill on a completed/partial order (if the service allows it). */
  @Post('orders/:id/refill')
  @UseGuards(RateLimitGuard)
  @RateLimit(10, 60_000)
  refill(@Req() req: Request, @Param('id') id: string) {
    return this.boosting.refill(userIdOf(req), id);
  }

  /** Cancel an in-flight order and refund the wallet. */
  @Post('orders/:id/cancel')
  @UseGuards(RateLimitGuard)
  @RateLimit(10, 60_000)
  cancel(@Req() req: Request, @Param('id') id: string) {
    return this.boosting.cancel(userIdOf(req), id);
  }

  /* ---------------------------------------------------------- */

  private providerOrThrow(value?: string): BoostingProviderId {
    const provider = (value ?? '').toUpperCase() as BoostingProviderId;

    if (!BOOSTING_PROVIDER_IDS.includes(provider)) {
      throw new BadRequestException(
        `provider must be one of: ${BOOSTING_PROVIDER_IDS.join(', ')}`,
      );
    }

    return provider;
  }
}
