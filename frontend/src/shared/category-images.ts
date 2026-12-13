// Single source of truth for category artwork (files live in /public).
const CATEGORY_IMAGES: Record<string, string> = {
  FACEBOOK_PAGE: "/facebook-category.png",
  FACEBOOK_COUNTRY: "/facebook-category.png",
  INSTAGRAM_FOLLOWERS: "/instagram-category.png",
  TIKTOK_FOLLOWERS: "/tiktok-category.png",
  TIKTOK_COUNTRY: "/tiktok-category.png",
  VPN: "/vpn-category.png",
  TUTORIAL: "/tutorials-category.png",
  WEBSITE_CREATION: "/website-creation-category.png",
  ALL_WORKING_TOOLS: "/working-tools-category.png",
  MAIL: "/mail-category.png",
  ICLOUD: "/icloud-category.png",
};

export const FALLBACK_IMAGE = "/social-logs/social-platforms.jpg";

export function categoryImage(category: string, platform?: string | null): string {
  // TextPlus and NextPlus share a category but each has its own artwork.
  if (platform === "TEXTPLUS") return "/textplus-category.png";
  if (platform === "NEXTPLUS") return "/nextplus-category.png";
  return CATEGORY_IMAGES[category] ?? FALLBACK_IMAGE;
}

// Wide version of the same artwork, for card covers.
export function categoryBanner(category: string, platform?: string | null): string {
  return categoryImage(category, platform).replace("-category.png", "-banner.jpg");
}
