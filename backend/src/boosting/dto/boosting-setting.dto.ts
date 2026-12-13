import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

import { BOOSTING_PROVIDER_IDS } from '../../providers/perfectpanel/perfectpanel.types';

/** Admin toggle/markup for one boosting provider. */
export class UpdateBoostingSettingDto {
  @IsIn(BOOSTING_PROVIDER_IDS)
  provider: (typeof BOOSTING_PROVIDER_IDS)[number];

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  /** Percentage added on top of the provider's USD cost. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000)
  markupPercent?: number;
}

/** Admin override of the markup on a single service. */
export class UpdateServiceMarkupDto {
  @IsIn(BOOSTING_PROVIDER_IDS)
  provider: (typeof BOOSTING_PROVIDER_IDS)[number];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000)
  markupPercent?: number | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
