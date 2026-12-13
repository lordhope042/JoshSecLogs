import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { UserRole } from '@prisma/client';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { BoostingService } from './boosting.service';
import { BoostingOrderStatus } from './boosting.service';
import {
  UpdateBoostingSettingDto,
  UpdateServiceMarkupDto,
} from './dto/boosting-setting.dto';
import {
  BOOSTING_PROVIDER_IDS,
  BoostingProviderId,
} from '../providers/perfectpanel/perfectpanel.types';

@Controller('admin/boosting')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class BoostingAdminController {
  constructor(private readonly boosting: BoostingService) {}

  /** Panel balances,  markup, service counts and order totals. */
  @Get('overview')
  overview() {
    return this.boosting.adminOverview();
  }

  /** Enable/disable a panel or change its default markup. */
  @Patch('settings')
  updateSetting(@Body() dto: UpdateBoostingSettingDto) {
    return this.boosting.updateSetting(dto);
  }

  /** Force a full catalogue pull from the panel. */
  @Post('sync/:provider')
  sync(@Param('provider') provider: string) {
    return this.boosting.syncCatalogue(this.providerOrThrow(provider));
  }

  /** Per-service markup override, or hide a single service. */
  @Patch('services/:provider/:serviceId')
  updateService(
    @Param('provider') provider: string,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @Body() dto: UpdateServiceMarkupDto,
  ) {
    return this.boosting.updateServiceMarkup(
      this.providerOrThrow(provider),
      serviceId,
      dto,
    );
  }

  /** Recent orders across every user. */
  @Get('orders')
  orders(
    @Query('provider') provider?: string,
    @Query('take') take?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    const parsed = Number(take);

    return this.boosting.adminOrders(
      provider ? this.providerOrThrow(provider) : undefined,
      Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 100,
      this.statusesOrThrow(status),
      search,
    );
  }

  /** Per-status totals for the admin order tabs. */
  @Get('orders/counts')
  orderCounts() {
    return this.boosting.adminOrderCounts();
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

  /** `status` accepts one value or a comma-separated list, e.g. `PENDING,PROCESSING`. */
  private statusesOrThrow(value?: string): BoostingOrderStatus[] | undefined {
    const raw = (value ?? '').trim();

    if (!raw) return undefined;

    const allowed = Object.values(BoostingOrderStatus);
    const parsed = raw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const invalid = parsed.filter((s) => !allowed.includes(s as BoostingOrderStatus));

    if (invalid.length > 0) {
      throw new BadRequestException(
        `status must be one of: ${allowed.join(', ')} (got ${invalid.join(', ')})`,
      );
    }

    return parsed as BoostingOrderStatus[];
  }
}
