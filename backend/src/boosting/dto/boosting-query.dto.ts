import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

import { BOOSTING_PROVIDER_IDS } from '../../providers/perfectpanel/perfectpanel.types';

/** Query for the catalogue endpoints. */
export class BoostingCatalogueQueryDto {
  @IsIn(BOOSTING_PROVIDER_IDS)
  provider: (typeof BOOSTING_PROVIDER_IDS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  /** Set to "true" to read the panel live instead of the synced catalogue. */
  @IsOptional()
  @IsString()
  live?: string;
}

/** Query for the user's boosting orders. */
export class BoostingOrdersQueryDto {
  @IsOptional()
  @IsIn(BOOSTING_PROVIDER_IDS)
  provider?: (typeof BOOSTING_PROVIDER_IDS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  status?: string;
}

/** Preview an order's price without placing it. */
export class QuoteBoostingOrderDto {
  @IsIn(BOOSTING_PROVIDER_IDS)
  provider: (typeof BOOSTING_PROVIDER_IDS)[number];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  serviceId: number;

  @IsOptional()
  @Type(() => Number)
  quantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  comments?: string;
}
