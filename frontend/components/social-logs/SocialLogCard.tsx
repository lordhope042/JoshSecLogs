"use client";

import { Lock } from "lucide-react";

import { categoryBanner } from "@/shared/category-images";
import { SocialLog, SocialLogCategoryValue, SocialLogPageType } from "@/types/social-log";

export interface SocialLogStockGroup {
  key: string;
  platform: string;
  category: string;
  pageType: string | null;
  country: string | null;
  vpnType: string | null;
  /** Instagram sub-type label, VPN variant label, tutorial label, or
      website-service label — surfaces as the card's sub-line. */
  subType: string | null;
  logs: SocialLog[];
}

/** Storefront-only mute: preserve source records and admin management. */
export function isHiddenSocialLog(log: Pick<SocialLog, "platform" | "category" | "tutorialType">): boolean {
  const platform = String(log.platform ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return platform === "X" || platform.includes("TWITTER") || log.category === "TWITTER_FOLLOWERS" || log.tutorialType === "TWITTER_ADS";
}

export function groupLogsIntoStock(logs: SocialLog[]): SocialLogStockGroup[] {
  const groups = new Map<string, SocialLog[]>();

  for (const log of logs) {
    const key = `${log.platform}|${log.category}|${log.pageType ?? ""}|${log.country ?? ""}|${log.instagramSubType ?? ""}|${log.vpnType ?? ""}|${log.tutorialType ?? ""}|${log.websiteType ?? ""}|${log.workingToolType ?? ""}|${log.followers ?? ""}`;
    const existing = groups.get(key);
    if (existing) existing.push(log);
    else groups.set(key, [log]);
  }

  return Array.from(groups.entries()).map(([key, groupLogs]) => {
    const sorted = [...groupLogs].sort(
      (a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime(),
    );
    const first = sorted[0];
    return {
      key,
      platform: first.platform,
      category: first.category,
      pageType: first.pageType,
      country: first.country,
      vpnType: first.vpnType,
      subType: subTypeLabel(first),
      logs: sorted,
    };
  });
}

interface StaticListingType {
  category: SocialLogCategoryValue;
  pageType?: SocialLogPageType;
  country?: string;
  /** Follower tier for *_FOLLOWERS categories (0 = Empty Aged) */
  followers?: number;
  platform?: string;
  instagramSubType?: string;
  vpnType?: string;
  tutorialType?: string;
  websiteType?: string;
  workingToolType?: string;
}

const STATIC_LISTING_TYPES: StaticListingType[] = [
  // 1. FACEBOOK_PAGE — 4 page types
  { category: "FACEBOOK_PAGE", pageType: "CREATE_PAGE" },
  { category: "FACEBOOK_PAGE", pageType: "CREATED_PAGE" },
  { category: "FACEBOOK_PAGE", pageType: "MULTI_PAGE" },
  { category: "FACEBOOK_PAGE", pageType: "PAGE_WITH_FOLLOWERS" },

  // 2. FACEBOOK_COUNTRY — REMOVED
  // { category: "FACEBOOK_COUNTRY", country: "USA" },
  // { category: "FACEBOOK_COUNTRY", country: "CANADA" },
  // { category: "FACEBOOK_COUNTRY", country: "SPAIN" },
  // { category: "FACEBOOK_COUNTRY", country: "AUSTRALIA" },
  // { category: "FACEBOOK_COUNTRY", country: "NETHERLANDS" },
  // { category: "FACEBOOK_COUNTRY", country: "BELGIUM" },

  // 3. INSTAGRAM_FOLLOWERS — 3 sub-types (removed AGED_1K)
  { category: "INSTAGRAM_FOLLOWERS", instagramSubType: "MONTHS_OLD" },
  { category: "INSTAGRAM_FOLLOWERS", instagramSubType: "EMPTY_AGED" },
  { category: "INSTAGRAM_FOLLOWERS", instagramSubType: "AGED_500" },
  // { category: "INSTAGRAM_FOLLOWERS", instagramSubType: "AGED_1K" }, // REMOVED

  // 5. VPN — 4 provider/duration variants
  { category: "VPN", vpnType: "PIA_7D" },
  { category: "VPN", vpnType: "EXPRESS_1M" },
  { category: "VPN", vpnType: "HMA_1M" },
  { category: "VPN", vpnType: "NORD_1M" },

  // 6. TEXTPLUS_NEXTPLUS — 2 apps (distinguished by platform)
  { category: "TEXTPLUS_NEXTPLUS", platform: "TEXTPLUS" },
  { category: "TEXTPLUS_NEXTPLUS", platform: "NEXTPLUS" },

  // 7. TIKTOK_FOLLOWERS — 3 tiers (removed 100)
  // { category: "TIKTOK_FOLLOWERS", followers: 100 }, // REMOVED
  { category: "TIKTOK_FOLLOWERS", followers: 200 },
  { category: "TIKTOK_FOLLOWERS", followers: 500 },
  { category: "TIKTOK_FOLLOWERS", followers: 1000 },

  // 8. TIKTOK_COUNTRY — 5 fixed countries (aged TikTok)
  { category: "TIKTOK_COUNTRY", country: "USA" },
  { category: "TIKTOK_COUNTRY", country: "UK" },
  { category: "TIKTOK_COUNTRY", country: "CANADA" },
  { category: "TIKTOK_COUNTRY", country: "GERMANY" },
  { category: "TIKTOK_COUNTRY", country: "RANDOM" },

  // 9. TUTORIAL — 4 ad-platform tutorials
  { category: "TUTORIAL", tutorialType: "FACEBOOK_ADS" },
  { category: "TUTORIAL", tutorialType: "INSTAGRAM_ADS" },
  { category: "TUTORIAL", tutorialType: "TIKTOK_ADS" },

  // 10. WEBSITE_CREATION — 4 website services
  { category: "WEBSITE_CREATION", websiteType: "LOGS_WEBSITE" },
  { category: "WEBSITE_CREATION", websiteType: "SMS_WEBSITE" },
  { category: "WEBSITE_CREATION", websiteType: "BOTH_WEBSITE" },
  { category: "WEBSITE_CREATION", websiteType: "BOOSTING_WEBSITE" },

  // 11. MAIL — 3 variants
  { category: "MAIL", platform: "GMAIL" },
  { category: "MAIL", platform: "OUTLOOK" },
  { category: "MAIL", platform: "MAIL" },
  // 13. ICLOUD — USA iCloud logs
  { category: "ICLOUD", country: "USA" },
  // 12. ALL_WORKING_TOOLS — 3 generic tool boxes
  { category: "ALL_WORKING_TOOLS", workingToolType: "TOOL_1" },
  { category: "ALL_WORKING_TOOLS", workingToolType: "TOOL_2" },
  { category: "ALL_WORKING_TOOLS", workingToolType: "TOOL_3" },


];

const FOLLOWER_TIER_FLOORS: Partial<Record<SocialLogCategoryValue, number>> = {
  TWITTER_FOLLOWERS: 0,
  TIKTOK_FOLLOWERS: 200, // Updated since 100 is removed
};

const FOLLOWER_TIER_FLOORS_ARRAY: Partial<Record<SocialLogCategoryValue, number[]>> = {
  TWITTER_FOLLOWERS: [0, 100, 200, 500], // Removed 1000
  TIKTOK_FOLLOWERS: [200, 500, 1000], // Removed 100
};

export function buildStaticStockGroups(logs: SocialLog[]): SocialLogStockGroup[] {
  const storefrontLogs = logs.filter((log) => !isHiddenSocialLog(log));

  return STATIC_LISTING_TYPES.map((type) => {
    const matching = storefrontLogs.filter((l) => {
      if (l.category !== type.category) return false;
      if (type.pageType && l.pageType !== type.pageType) return false;
      if (type.country && l.country !== type.country) return false;
      if (type.platform && l.platform !== type.platform) return false;
      if (type.instagramSubType && l.instagramSubType !== type.instagramSubType) return false;
      if (type.vpnType && l.vpnType !== type.vpnType) return false;
      if (type.tutorialType && l.tutorialType !== type.tutorialType) return false;
      if (type.websiteType && l.websiteType !== type.websiteType) return false;
      if (type.workingToolType && l.workingToolType !== type.workingToolType) return false;
      if (type.followers !== undefined) {
        const lf = l.followers;
        if (lf === null || lf === undefined) {
          return type.followers === FOLLOWER_TIER_FLOORS[type.category];
        }
        if (lf === type.followers) return true;
        const floors = FOLLOWER_TIER_FLOORS_ARRAY[type.category];
        if (floors) {
          const nearest = floors.filter((f) => lf >= f).pop() ?? floors[0];
          return nearest === type.followers;
        }
        return false;
      }
      return true;
    });

    const sorted = [...matching].sort(
      (a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime(),
    );

    const first = sorted[0];

    return {
      key: `${type.category}|${type.pageType ?? ""}|${type.country ?? ""}|${type.platform ?? ""}|${type.instagramSubType ?? ""}|${type.vpnType ?? ""}|${type.tutorialType ?? ""}|${type.websiteType ?? ""}|${type.workingToolType ?? ""}|${type.followers ?? ""}`,
      platform: first?.platform ?? type.platform ?? type.category,
      category: type.category,
      pageType: type.pageType ?? null,
      country: type.country ?? first?.country ?? null,
      vpnType: type.vpnType ?? first?.vpnType ?? null,
      subType: staticSubTypeLabel(type),
      logs: sorted,
    };
  });
}

interface Props {
  group: SocialLogStockGroup;
  onView: (id: string) => void;
  searchQuery?: string;
}

const money = (price?: number) => `₦${Number(price ?? 0).toLocaleString()}`;

function HighlightedText({ text, query }: { text: string; query?: string }) {
  if (!query?.trim()) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(query.trim().toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-orange-200 px-0.5 text-inherit dark:bg-orange-500/40">
        {text.slice(idx, idx + query.trim().length)}
      </mark>
      {text.slice(idx + query.trim().length)}
    </>
  );
}

export const CATEGORY_LABELS: Record<string, string> = {
  FACEBOOK_PAGE: "Facebook Page",
  FACEBOOK_COUNTRY: "Facebook",
  TWITTER_FOLLOWERS: "Twitter / X",
  INSTAGRAM_FOLLOWERS: "Instagram",
  VPN: "VPN",
  TEXTPLUS_NEXTPLUS: "Texting App",
  TELEGRAM_ACCOUNT: "Telegram",
  TUTORIAL: "Tutorial",
  TIKTOK_COUNTRY: "TikTok",
  TIKTOK_FOLLOWERS: "TikTok",
  WEBSITE_CREATION: "Website Creation",
  MAIL: "Mail",
  ALL_WORKING_TOOLS: "All Working Tools",
  ICLOUD: "iCloud",
};

export const PAGE_TYPE_LABELS: Record<string, string> = {
  CREATE_PAGE: "Create Page",
  CREATED_PAGE: "Created Page",
  MULTI_PAGE: "2 Created Page",
  PAGE_WITH_FOLLOWERS: "Created Page with 1K+ Followers",
};

export const INSTAGRAM_SUBTYPE_LABELS: Record<string, string> = {
  MONTHS_OLD: "Months Old Instagram",
  EMPTY_AGED: "Empty Aged Instagram",
  AGED_500: "Aged Instagram with 500+",
  AGED_1K: "Aged Instagram with 1K+",
};

export const VPN_TYPE_LABELS: Record<string, string> = {
  PIA_7D: "7 Days PIA VPN",
  EXPRESS_1M: "Express VPN One Month",
  HMA_1M: "HMA VPN One Month",
  NORD_1M: "Nord VPN One Month",
};

export const VPN_HEADING_LABELS: Record<string, string> = {
  PIA_7D: "PIA VPN",
  EXPRESS_1M: "Express VPN",
  HMA_1M: "HMA VPN",
  NORD_1M: "Nord VPN",
};

export const TUTORIAL_TYPE_LABELS: Record<string, string> = {
  FACEBOOK_ADS: "Facebook Ads Tutorial",
  INSTAGRAM_ADS: "Instagram Ads Tutorial",
  TIKTOK_ADS: "TikTok Ads Tutorial",
  TWITTER_ADS: "Twitter Ads Tutorial",
};

export const WEBSITE_TYPE_LABELS: Record<string, string> = {
  LOGS_WEBSITE: "Logs Website",
  SMS_WEBSITE: "SMS Website",
  BOTH_WEBSITE: "Both Logs and SMS Website",
  BOOSTING_WEBSITE: "Boosting Website",
};

export const COUNTRY_LABELS: Record<string, string> = {
  USA: "USA",
  CANADA: "Canada",
  SPAIN: "Spain",
  AUSTRALIA: "Australia",
  NETHERLANDS: "Netherlands",
  BELGIUM: "Belgium",
  UK: "UK",
  GERMANY: "Germany",
  RANDOM: "Random Country",
};

export function formatFollowersTier(value: number): string {
  if (value === 0) return "Empty Aged";
  if (value >= 1000) return `${(value / 1000).toString().replace(/\.0$/, "")}K+`;
  return `${value}+`;
}

function subTypeLabel(log: SocialLog): string | null {
  if (log.pageType) return PAGE_TYPE_LABELS[log.pageType] ?? log.pageType;
  if (log.instagramSubType) return INSTAGRAM_SUBTYPE_LABELS[log.instagramSubType] ?? log.instagramSubType;
  if (log.vpnType) return VPN_TYPE_LABELS[log.vpnType] ?? log.vpnType;
  if (log.tutorialType) return TUTORIAL_TYPE_LABELS[log.tutorialType] ?? log.tutorialType;
  if (log.websiteType) return WEBSITE_TYPE_LABELS[log.websiteType] ?? log.websiteType;
  if (log.workingToolType) return "Available Tool";
  if (log.country) return COUNTRY_LABELS[log.country] ?? log.country;
  if (typeof log.followers === "number" && log.followers >= 0) return formatFollowersTier(log.followers);
  if (log.platform === "TEXTPLUS") return "TextPlus";
  if (log.platform === "NEXTPLUS") return "NextPlus";
  return null;
}

function staticSubTypeLabel(type: StaticListingType): string | null {
  if (type.pageType) return PAGE_TYPE_LABELS[type.pageType] ?? type.pageType;
  if (type.instagramSubType) return INSTAGRAM_SUBTYPE_LABELS[type.instagramSubType] ?? type.instagramSubType;
  if (type.vpnType) return VPN_TYPE_LABELS[type.vpnType] ?? type.vpnType;
  if (type.tutorialType) return TUTORIAL_TYPE_LABELS[type.tutorialType] ?? type.tutorialType;
  if (type.websiteType) return WEBSITE_TYPE_LABELS[type.websiteType] ?? type.websiteType;
  if (type.workingToolType) return "Available Tool";
  if (type.country) return COUNTRY_LABELS[type.country] ?? type.country;
  if (type.followers !== undefined) return formatFollowersTier(type.followers);
  if (type.platform === "TEXTPLUS") return "TextPlus";
  if (type.platform === "NEXTPLUS") return "NextPlus";
  return null;
}

export default function SocialLogCard({ group, onView, searchQuery }: Props) {
  const representative = group.logs[0];
  const count = group.logs.length;
  const isSold = count === 0;

  const isWorkingTool = group.category === "ALL_WORKING_TOOLS";

  const categoryLabel = CATEGORY_LABELS[group.category] ?? group.platform;
  const platformLogo = categoryBanner(group.category, group.platform);
  const hasUploadedPhoto = Boolean(representative?.image && !/\.svg(?:$|\?)/i.test(representative.image));
  const coverImage = hasUploadedPhoto ? representative?.image : platformLogo;
  const subLabel = group.subType ?? (group.pageType ? PAGE_TYPE_LABELS[group.pageType] ?? group.pageType : group.country ?? undefined);

  const heading = (() => {
    if (group.category === "VPN" && group.vpnType) {
      return VPN_HEADING_LABELS[group.vpnType] ?? categoryLabel;
    }
    if (group.category === "TIKTOK_COUNTRY" && group.country) {
      const countryName = COUNTRY_LABELS[group.country] ?? group.country;
      return `${countryName} TikTok`;
    }
    if (group.category === "TEXTPLUS_NEXTPLUS") {
      if (group.platform === "TEXTPLUS") return "TextPlus";
      if (group.platform === "NEXTPLUS") return "NextPlus";
    }
    if (group.category === "MAIL") {
      if (group.platform === "GMAIL") return "Gmail Account";
      if (group.platform === "OUTLOOK") return "Outlook Account";
      return "Mail Account";
    }
    if (group.category === "ALL_WORKING_TOOLS") {
      // Use the username/label from the representative log if available
      return representative?.username || "Working Tool";
    }
    if (group.category === "ICLOUD") {
      return "USA iCloud";
    }
    return categoryLabel;
  })();

  const prices = group.logs.map((l) => Number(l.price) || 0);
  const hasPrices = prices.length > 0;
  const minPrice = hasPrices ? Math.min(...prices) : 0;
  const maxPrice = hasPrices ? Math.max(...prices) : 0;
  const uniformPrice = minPrice === maxPrice;

  const label = subLabel && subLabel !== heading ? subLabel : categoryLabel;
  const title = heading === label ? heading : `${heading} · ${label}`;

  return (
    <article
      className={`group flex min-h-[178px] min-w-0 flex-col gap-1.5 rounded-xl border border-zinc-200 bg-white p-3 shadow-sm transition duration-200 dark:border-zinc-800 dark:bg-zinc-900 ${
        isSold ? "" : "hover:border-orange-400 hover:shadow-md motion-safe:hover:-translate-y-0.5"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <div aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800">
          {coverImage ? (
            <img
              src={coverImage}
              alt=""
              width={40}
              height={40}
              loading="lazy"
              className={`size-full object-cover ${isSold ? "grayscale" : "motion-safe:transition-transform motion-safe:group-hover:scale-105"}`}
              onError={({ currentTarget }) => {
                const fallback = "/social-logs/social-platforms.jpg";
                if (currentTarget.getAttribute("src") !== fallback) currentTarget.src = fallback;
              }}
            />
          ) : (
            <span className="text-xl">{isWorkingTool ? "🔧" : "👤"}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 title={title} className="truncate text-sm font-bold leading-5 text-zinc-900 dark:text-white">
            <HighlightedText text={heading} query={searchQuery} />
          </h3>
          <p title={label} className="mt-0.5 w-fit max-w-full wrap-anywhere rounded bg-orange-50 px-1.5 py-px text-xs font-medium leading-4 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300">
            <HighlightedText text={label} query={searchQuery} />
          </p>
        </div>
      </div>

      {representative?.description?.trim() && (
        <p className="line-clamp-2 text-[13px] leading-[18px] whitespace-pre-line wrap-anywhere text-zinc-600 dark:text-zinc-400">
          {representative.description.trim()}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-baseline justify-end gap-x-3 text-right tabular-nums">
        <span className="text-xs font-medium leading-[18px] text-zinc-600 dark:text-zinc-400">
          {isSold ? "Out of stock" : `In stock: ${count}`}
        </span>
        {hasPrices && (
          <strong className="wrap-anywhere text-sm font-bold leading-[18px] text-orange-700 dark:text-orange-400">
            {uniformPrice ? money(minPrice) : `From ${money(minPrice)}`}
          </strong>
        )}
      </div>

      <button
        type="button"
        disabled={isSold}
        aria-label={`${isSold ? "Sold out" : "Buy"} — ${title}`}
        onClick={() => representative && onView(representative.id)}
        className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1 text-sm! font-bold! leading-4! text-white transition-colors enabled:hover:bg-orange-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-600 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-400"
      >
        {isSold ? <><Lock size={14} aria-hidden="true" /> Sold out</> : "Buy"}
      </button>
    </article>
  );
}
