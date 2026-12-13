import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

import { BOOSTING_PROVIDER_IDS } from '../../providers/perfectpanel/perfectpanel.types';

/**
 * Payload for placing a boosting order.
 *
 * Only the fields relevant to the selected service's `type` are forwarded to
 * the panel — everything else is ignored. `link` is always required (it is the
 * target URL/username for every PerfectPanel service type).
 */
export class CreateBoostingOrderDto {
  @IsIn(BOOSTING_PROVIDER_IDS, {
    message: 'provider must be JAP or PEAKERR',
  })
  provider: (typeof BOOSTING_PROVIDER_IDS)[number];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  serviceId: number;

  @IsString()
  @MinLength(3)
  @MaxLength(2048)
  link: string;

  /** Required for quantity-based services; ignored for custom-comments types. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity?: number;

  /** Custom Comments — one comment per line. */
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  comments?: string;

  /** Mentions Custom List / Comment Replies. */
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  usernames?: string;

  /** Mentions with Hashtags. */
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  hashtags?: string;

  /** Mentions Hashtag — single hashtag to scrape. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  hashtag?: string;

  /** Mentions User Followers / Comment Replies. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  username?: string;

  /** Mentions Media Likers. */
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  media?: string;

  /** SEO services. */
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  keywords?: string;

  /** Invites from Groups. */
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  groups?: string;

  /** Drip-feed. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  runs?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  interval?: number;

  /** Poll services. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  answerNumber?: number;

  /** Web Traffic. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  device?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  typeOfTraffic?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  googleKeyword?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  referringUrl?: string;

  /** Subscriptions. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  delay?: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  expiry?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  min?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  max?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  posts?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  oldPosts?: number;
}
