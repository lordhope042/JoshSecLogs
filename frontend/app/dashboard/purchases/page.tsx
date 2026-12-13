"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import {
  Loader2,
  Eye,
  EyeOff,
  Copy,
  Check,
  X,
  Calendar,
  BadgeCheck,
  KeyRound,
  MapPin,
  Users,
  Link as LinkIcon,
  Wrench,
  Search,
  ArrowDownUp,
  FileText,
  FileJson,
} from "lucide-react";

import {
  getMyPurchases,
  getPurchasedSocialLog,
} from "@/services/socialLogs";

import {
  CATEGORY_LABELS,
  COUNTRY_LABELS,
  INSTAGRAM_SUBTYPE_LABELS,
  PAGE_TYPE_LABELS,
  TUTORIAL_TYPE_LABELS,
  WEBSITE_TYPE_LABELS,
  VPN_HEADING_LABELS,
  VPN_TYPE_LABELS,
  formatFollowersTier,
} from "@/components/social-logs/SocialLogCard";

import { categoryBanner, categoryImage } from "@/shared/category-images";
import type { SocialLog, PurchasedSocialLog } from "@/types/social-log";

const money = (price?: string | number) =>
  `₦${Number(price ?? 0).toLocaleString()}`;

const PLATFORM_LABELS: Record<string, string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  TIKTOK: "TikTok",
  X: "X / Twitter",
  SNAPCHAT: "Snapchat",
  TELEGRAM: "Telegram",
  DISCORD: "Discord",
  REDDIT: "Reddit",
  LINKEDIN: "LinkedIn",
  YOUTUBE: "YouTube",
  GMAIL: "Gmail",
  OUTLOOK: "Outlook",
  VPN: "VPN",
  TEXTPLUS: "TextPlus",
  NEXTPLUS: "NextPlus",
  MAIL: "Mail",
  TOOL: "Working Tool",
  ICLOUD: "iCloud",
};

function platformLabel(platform?: string | null) {
  return PLATFORM_LABELS[String(platform ?? "").toUpperCase()] ?? platform ?? "Account";
}

function purchaseSubtype(log: Pick<SocialLog, "pageType" | "instagramSubType" | "vpnType" | "tutorialType" | "websiteType" | "workingToolType" | "country" | "followers" | "platform">) {
  if (log.pageType) return PAGE_TYPE_LABELS[log.pageType] ?? log.pageType;
  if (log.instagramSubType) return INSTAGRAM_SUBTYPE_LABELS[log.instagramSubType] ?? log.instagramSubType;
  if (log.vpnType) return VPN_TYPE_LABELS[log.vpnType] ?? log.vpnType;
  if (log.tutorialType) return TUTORIAL_TYPE_LABELS[log.tutorialType] ?? log.tutorialType;
  if (log.websiteType) return WEBSITE_TYPE_LABELS[log.websiteType] ?? log.websiteType;
  if (log.workingToolType) return `Working Tool ${log.workingToolType.replace("TOOL_", "")}`;
  if (log.country) return COUNTRY_LABELS[log.country] ?? log.country;
  if (typeof log.followers === "number") return formatFollowersTier(log.followers);
  if (log.platform === "TEXTPLUS" || log.platform === "NEXTPLUS") return platformLabel(log.platform);
  return null;
}

function purchaseTitle(log: Pick<SocialLog, "category" | "vpnType" | "username" | "platform">) {
  if (log.category === "VPN" && log.vpnType) return VPN_HEADING_LABELS[log.vpnType] ?? "VPN";
  if (log.category === "ALL_WORKING_TOOLS") return log.username || "Working Tool";
  if (log.category === "MAIL") return `${platformLabel(log.platform)} Account`;
  if (log.category === "ICLOUD") return "USA iCloud";
  return platformLabel(log.platform);
}

interface CredentialRow {
  label: string;
  value: string;
}

function buildCredentialRows(log: PurchasedSocialLog): CredentialRow[] {
  const rows: CredentialRow[] = [];

  const usernameValue = log.loginUsername ?? log.username;
  if (usernameValue) rows.push({ label: "Username", value: usernameValue });

  if (log.password) rows.push({ label: "Password", value: log.password });

  if (log.twoFactorSecret)
    rows.push({ label: "2FA", value: log.twoFactorSecret });

  if (log.loginEmail) rows.push({ label: "Mail", value: log.loginEmail });

  if (log.emailPassword)
    rows.push({ label: "Mail Password", value: log.emailPassword });

  if (log.recoveryEmail)
    rows.push({ label: "Recovery Mail", value: log.recoveryEmail });

  if (log.loginPhone) rows.push({ label: "Phone", value: log.loginPhone });

  if (log.backupCodes && log.backupCodes.length > 0)
    rows.push({ label: "Backup Codes", value: log.backupCodes.join(", ") });

  if (log.cookies) {
    const cookieStr =
      typeof log.cookies === "string"
        ? log.cookies
        : JSON.stringify(log.cookies);
    rows.push({ label: "Cookies", value: cookieStr });
  }

  // ADD THIS: Show tool link for working tools
  if (log.toolLink) {
    rows.push({ label: "Tool Link", value: log.toolLink });
  }

  // iCloud — matches the log format: MAIL / PASSWORD / DOB / NUMBER / SMS site
  if (log.dateOfBirth) {
    rows.push({ label: "Date of Birth", value: log.dateOfBirth });
  }

  if (log.smsNumber) {
    rows.push({ label: "Number", value: log.smsNumber });
  }

  if (log.smsLink) {
    rows.push({ label: "SMS Site", value: log.smsLink });
  }

  return rows;
}

interface PurchaseBatch {
  key: string;
  category: string;
  pageType: string | null;
  country: string | null;
  platform: string;
  price: number;
  purchasedAt: string | null;
  logs: SocialLog[];
}

const BATCH_WINDOW_MS = 5000;

function groupPurchasesIntoBatches(purchases: SocialLog[]): PurchaseBatch[] {
  const sorted = [...purchases].sort(
    (a, b) => new Date(a.purchasedAt ?? 0).getTime() - new Date(b.purchasedAt ?? 0).getTime(),
  );

  const batches: PurchaseBatch[] = [];

  for (const log of sorted) {
    const logTime = new Date(log.purchasedAt ?? 0).getTime();
    const logPrice = Number(log.price) || 0;

    const match = batches.find((b) => {
      if (b.category !== log.category) return false;
      if (b.platform !== log.platform) return false;
      if ((b.pageType ?? null) !== (log.pageType ?? null)) return false;
      if ((b.country ?? null) !== (log.country ?? null)) return false;
      if ((b.logs[0].instagramSubType ?? null) !== (log.instagramSubType ?? null)) return false;
      if ((b.logs[0].vpnType ?? null) !== (log.vpnType ?? null)) return false;
      if ((b.logs[0].tutorialType ?? null) !== (log.tutorialType ?? null)) return false;
      if ((b.logs[0].websiteType ?? null) !== (log.websiteType ?? null)) return false;
      if ((b.logs[0].workingToolType ?? null) !== (log.workingToolType ?? null)) return false;
      if ((b.logs[0].followers ?? null) !== (log.followers ?? null)) return false;
      if (b.price !== logPrice) return false;
      const anchorTime = new Date(b.logs[0].purchasedAt ?? 0).getTime();
      return Math.abs(logTime - anchorTime) <= BATCH_WINDOW_MS;
    });

    if (match) {
      match.logs.push(log);
    } else {
      batches.push({
        key: `${log.category}|${log.platform}|${log.pageType ?? ""}|${log.instagramSubType ?? ""}|${log.vpnType ?? ""}|${log.tutorialType ?? ""}|${log.websiteType ?? ""}|${log.workingToolType ?? ""}|${log.country ?? ""}|${log.followers ?? ""}|${logPrice}|${log.purchasedAt ?? log.id}`,
        category: log.category,
        pageType: log.pageType ?? null,
        country: log.country ?? null,
        platform: log.platform,
        price: logPrice,
        purchasedAt: log.purchasedAt ?? null,
        logs: [log],
      });
    }
  }

  return batches.reverse();
}

export default function MyPurchasesPage() {
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const [purchases, setPurchases] = useState<SocialLog[]>([]);
  const [loading, setLoading] = useState(true);

  const batches = useMemo(() => groupPurchasesIntoBatches(purchases), [purchases]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<"all" | "7" | "30" | "90">("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [priceFilter, setPriceFilter] = useState<"all" | "low" | "mid" | "high">("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "price-high" | "price-low" | "platform">("newest");
  const [exporting, setExporting] = useState<"txt" | "json" | null>(null);

  const platformOptions = useMemo(
    () => Array.from(new Set(batches.map((batch) => batch.platform))).sort(),
    [batches],
  );

  const filteredBatches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const cutoff = dateFilter === "all" ? null : Date.now() - Number(dateFilter) * 24 * 60 * 60 * 1000;

    return batches
      .filter((batch) => {
        const representative = batch.logs[0];
        const subtype = purchaseSubtype(representative) ?? "";
        const searchable = [
          batch.category,
          platformLabel(batch.platform),
          representative.username,
          subtype,
          representative.country ?? "",
        ].join(" ").toLowerCase();
        const total = batch.logs.reduce((sum, log) => sum + (Number(log.price) || 0), 0);
        const purchasedTime = new Date(batch.purchasedAt ?? 0).getTime();
        const matchesPrice =
          priceFilter === "all" ||
          (priceFilter === "low" && total < 10000) ||
          (priceFilter === "mid" && total >= 10000 && total < 50000) ||
          (priceFilter === "high" && total >= 50000);

        return (
          (!query || searchable.includes(query)) &&
          (platformFilter === "all" || batch.platform === platformFilter) &&
          (!cutoff || purchasedTime >= cutoff) &&
          matchesPrice
        );
      })
      .sort((a, b) => {
        if (sortBy === "platform") return platformLabel(a.platform).localeCompare(platformLabel(b.platform));
        if (sortBy === "price-high" || sortBy === "price-low") {
          const aPrice = a.logs.reduce((sum, log) => sum + (Number(log.price) || 0), 0);
          const bPrice = b.logs.reduce((sum, log) => sum + (Number(log.price) || 0), 0);
          return sortBy === "price-high" ? bPrice - aPrice : aPrice - bPrice;
        }
        const aTime = new Date(a.purchasedAt ?? 0).getTime();
        const bTime = new Date(b.purchasedAt ?? 0).getTime();
        return sortBy === "newest" ? bTime - aTime : aTime - bTime;
      });
  }, [batches, dateFilter, platformFilter, priceFilter, searchQuery, sortBy]);

  const categorizedBatches = useMemo(() => {
    const grouped = new Map<string, PurchaseBatch[]>();
    for (const batch of filteredBatches) {
      const existing = grouped.get(batch.category) ?? [];
      existing.push(batch);
      grouped.set(batch.category, existing);
    }
    return Array.from(grouped.entries());
  }, [filteredBatches]);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selected, setSelected] = useState<PurchasedSocialLog | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const [batchOpen, setBatchOpen] = useState(false);
  const [activeBatch, setActiveBatch] = useState<PurchaseBatch | null>(null);
  const [highlightedBatchKey, setHighlightedBatchKey] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function loadPurchases() {
    try {
      const data = await getMyPurchases();
      setPurchases(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPurchases();
  }, []);

  useEffect(() => {
    if (!highlightId || batches.length === 0) return;

    const matchingBatch = batches.find((batch) =>
      batch.logs.some((log) => log.id === highlightId),
    );
    if (!matchingBatch) return;

    setHighlightedBatchKey(matchingBatch.key);
    window.requestAnimationFrame(() => {
      document
        .querySelector(`[data-purchase-batch="${CSS.escape(matchingBatch.key)}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => {
      setHighlightedBatchKey(null);
    }, 3800);

    return () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    };
  }, [batches, highlightId]);

  async function openDetail(id: string) {
    setBatchOpen(false);
    setDetailOpen(true);
    setDetailLoading(true);
    setSelected(null);
    setRevealed(false);
    setCopiedLabel(null);

    try {
      const data = await getPurchasedSocialLog(id);
      setSelected(data);
    } catch (e) {
      console.error(e);
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setDetailOpen(false);
    setSelected(null);
    setRevealed(false);
  }

  function openBatch(batch: PurchaseBatch) {
    setActiveBatch(batch);
    setBatchOpen(true);
  }

  function closeBatch() {
    setBatchOpen(false);
    setActiveBatch(null);
  }

  async function copyValue(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedLabel(label);
    setTimeout(() => setCopiedLabel(null), 1500);
  }

  async function copyAll(rows: CredentialRow[]) {
    const text = rows.map((r) => `${r.label}: ${r.value}`).join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedLabel("ALL");
    setTimeout(() => setCopiedLabel(null), 1500);
  }

  async function exportPurchases(format: "txt" | "json") {
    if (purchases.length === 0 || exporting) return;
    setExporting(format);

    try {
      const details = await Promise.all(
        purchases.map(async (purchase) => {
          try {
            return await getPurchasedSocialLog(purchase.id);
          } catch {
            return purchase;
          }
        }),
      );

      const filename = `joshseclogs-purchases-${new Date().toISOString().slice(0, 10)}.${format}`;
      const content = format === "json"
        ? JSON.stringify(details, null, 2)
        : details.map((log) => {
            const rows = "loginUsername" in log ? buildCredentialRows(log as PurchasedSocialLog) : [];
            const credentials = rows.length > 0
              ? rows.map((row) => `${row.label}: ${row.value}`).join("\n")
              : "Credentials unavailable in this export.";
            return [
              `Category: ${CATEGORY_LABELS[log.category] ?? log.category}`,
              `Platform: ${platformLabel(log.platform)}`,
              `Username: ${log.username || "—"}`,
              `Subtype: ${purchaseSubtype(log) ?? "—"}`,
              `Price: ${money(log.price)}`,
              `Purchased: ${log.purchasedAt ? new Date(log.purchasedAt).toLocaleString() : "—"}`,
              credentials,
              "-".repeat(60),
            ].join("\n");
          }).join("\n");

      const blob = new Blob([content], { type: format === "json" ? "application/json" : "text/plain" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(null);
    }
  }

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">My Purchases</h1>
        <p className="text-gray-500 dark:text-zinc-400">Accounts and tools you've bought</p>
      </div>

      {batches.length > 0 && (
        <section className="space-y-4 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-[#0f172a] sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={17} />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search platform, username, category..."
                className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-4 text-sm text-gray-900 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-500/10 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
              />
            </div>
            <label className="flex h-11 items-center gap-2 rounded-xl border border-gray-200 px-3 text-sm dark:border-zinc-700">
              <ArrowDownUp size={15} className="text-orange-500" />
              <span className="sr-only">Sort purchases</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} className="bg-transparent text-gray-700 outline-none dark:text-zinc-200">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="price-high">Price: high to low</option>
                <option value="price-low">Price: low to high</option>
                <option value="platform">Platform A–Z</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-bold uppercase tracking-[0.12em] text-gray-400">Date</span>
            {[['all', 'All time'], ['7', '7 days'], ['30', '30 days'], ['90', '90 days']].map(([value, label]) => (
              <button key={value} onClick={() => setDateFilter(value as typeof dateFilter)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${dateFilter === value ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20" : "bg-gray-100 text-gray-600 hover:bg-orange-50 dark:bg-zinc-800 dark:text-zinc-300"}`}>{label}</button>
            ))}
            <span className="ml-2 mr-1 text-xs font-bold uppercase tracking-[0.12em] text-gray-400">Platform</span>
            <button onClick={() => setPlatformFilter("all")} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${platformFilter === "all" ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-300"}`}>All</button>
            {platformOptions.map((platform) => (
              <button key={platform} onClick={() => setPlatformFilter(platform)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${platformFilter === platform ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-300"}`}>{platformLabel(platform)}</button>
            ))}
            <span className="ml-2 mr-1 text-xs font-bold uppercase tracking-[0.12em] text-gray-400">Price</span>
            {[['all', 'All'], ['low', '< ₦10k'], ['mid', '₦10k–₦50k'], ['high', '₦50k+']].map(([value, label]) => (
              <button key={value} onClick={() => setPriceFilter(value as typeof priceFilter)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${priceFilter === value ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-300"}`}>{label}</button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3 dark:border-zinc-800">
            <p className="text-xs text-gray-500 dark:text-zinc-500">Showing {filteredBatches.length} of {batches.length} purchase groups</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => exportPurchases("txt")} disabled={Boolean(exporting)} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 transition hover:border-orange-400 hover:text-orange-500 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200">
                <FileText size={14} /> {exporting === "txt" ? "Exporting…" : "Export TXT"}
              </button>
              <button onClick={() => exportPurchases("json")} disabled={Boolean(exporting)} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50">
                <FileJson size={14} /> {exporting === "json" ? "Exporting…" : "Export JSON"}
              </button>
            </div>
          </div>
        </section>
      )}

      {batches.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#0f172a] p-10 text-center text-gray-400 dark:text-zinc-500">
          You haven't purchased any accounts yet.
        </div>
      ) : filteredBatches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500 dark:border-zinc-700 dark:bg-[#0f172a] dark:text-zinc-400">
          No purchases match your current search and filters.
        </div>
      ) : (
        <div className="space-y-8">
          {categorizedBatches.map(([category, categoryBatches]) => (
            <section key={category} aria-labelledby={`purchase-category-${category}`}>
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <h2 id={`purchase-category-${category}`} className="text-lg font-black text-gray-900 dark:text-white">
                    {CATEGORY_LABELS[category] ?? category}
                  </h2>
                  <p className="mt-1 text-xs text-gray-500 dark:text-zinc-500">
                    {categoryBatches.length} purchase{categoryBatches.length === 1 ? "" : "s"} in this category
                  </p>
                </div>
                <div className="h-px flex-1 bg-gray-200 dark:bg-zinc-800" />
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categoryBatches.map((batch) => {
            const isBatch = batch.logs.length > 1;
            const representative = batch.logs[0];
            const categoryLabel = CATEGORY_LABELS[batch.category] ?? batch.platform;
            const isWorkingTool = batch.category === "ALL_WORKING_TOOLS";
            const subLabel = purchaseSubtype(representative);
            const listingImage = representative.image || categoryBanner(representative.category, representative.platform);
            const title = purchaseTitle(representative);

            const totalPaid = batch.logs.reduce((sum, l) => sum + (Number(l.price) || 0), 0);

            return (
              <div
                key={batch.key}
                data-purchase-batch={batch.key}
                role="button"
                tabIndex={0}
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest("button, a")) return;
                  isBatch ? openBatch(batch) : openDetail(representative.id);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  isBatch ? openBatch(batch) : openDetail(representative.id);
                }}
                className={`group relative cursor-pointer overflow-hidden rounded-3xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#0f172a] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-400 hover:shadow-xl ${
                  highlightedBatchKey === batch.key ? "purchase-highlight" : ""
                }`}
              >
                {highlightedBatchKey === batch.key && (
                  <div className="purchase-highlight-label absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded-full bg-yellow-300 px-3 py-1 text-[11px] font-black uppercase tracking-[0.12em] text-yellow-950 shadow-lg shadow-yellow-500/30">
                    Just purchased
                  </div>
                )}
                {/* Cover */}
                <div className="relative flex h-40 items-center justify-center overflow-hidden bg-gradient-to-r from-orange-500 to-amber-500">
                  {listingImage ? (
                    <img
                      src={listingImage}
                      alt={`${title} purchased account`}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      onError={(event) => {
                        const fallback = categoryBanner(representative.category, representative.platform);
                        if (event.currentTarget.getAttribute("src") !== fallback) {
                          event.currentTarget.src = fallback;
                        } else {
                          event.currentTarget.style.display = "none";
                        }
                      }}
                    />
                  ) : (
                    <span className="text-5xl font-black text-gray-900 dark:text-white">
                      {isWorkingTool ? "🔧" : platformLabel(batch.platform).charAt(0)}
                    </span>
                  )}

                  <div className="absolute left-4 top-4 rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                    {categoryLabel}
                  </div>

                  <div
                    className={`absolute right-4 top-4 flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-white ${
                      isBatch ? "bg-blue-500/90" : "bg-green-500/90"
                    }`}
                  >
                    {isBatch ? (
                      <>
                        <Users size={13} />
                        Bought Together
                      </>
                    ) : (
                      <>
                        <BadgeCheck size={13} />
                        Owned
                      </>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div className="space-y-4 p-5">
                  <div>
                    <h3 className="truncate text-lg font-bold text-gray-900 dark:text-white">
                      {isBatch ? categoryLabel : isWorkingTool ? representative.username : representative.username ? `@${representative.username}` : title}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-400 dark:text-zinc-500">
                      <span className="rounded-full bg-orange-500/10 px-2.5 py-1 text-xs font-semibold text-orange-500">
                        {title}
                      </span>
                      {subLabel && subLabel !== title && (
                        <span className="flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs dark:bg-zinc-800">
                          {representative.country && <MapPin size={12} />}
                          {isBatch ? `${batch.logs.length} accounts · ` : ""}{subLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-gray-500 dark:text-zinc-400">
                    {batch.purchasedAt && (
                      <span className="flex items-center gap-1 rounded-full bg-gray-100 dark:bg-zinc-800 px-2.5 py-1">
                        <Calendar size={12} />
                        {new Date(batch.purchasedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-gray-200 dark:border-zinc-800 pt-4">
                    <div>
                      <p className="text-xs text-gray-400 dark:text-zinc-500">
                        {isBatch ? "Total Paid" : "Paid"}
                      </p>
                      <p className="text-xl font-bold text-orange-400">{money(totalPaid)}</p>
                    </div>

                    <button
                      onClick={() => (isBatch ? openBatch(batch) : openDetail(representative.id))}
                      className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-orange-600"
                    >
                      {isWorkingTool ? <LinkIcon size={15} /> : <KeyRound size={15} />}
                      {isWorkingTool ? "View Link" : isBatch ? "View Accounts" : "View Login"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* BATCH PICKER MODAL */}
      {batchOpen && activeBatch && (
        <div
          className="purchase-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={closeBatch}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="purchase-modal-panel max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#0f172a] p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {CATEGORY_LABELS[activeBatch.category] ?? activeBatch.platform}
                </h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">
                  {activeBatch.logs.length} accounts bought together
                </p>
              </div>
              <button
                onClick={closeBatch}
                className="rounded-lg p-1.5 text-gray-500 dark:text-zinc-400 transition hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 space-y-2">
              {activeBatch.logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-xl border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-900 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                      {log.category === "ALL_WORKING_TOOLS" ? log.username : log.username ? `@${log.username}` : purchaseTitle(log)}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-zinc-500">{money(log.price)}</p>
                  </div>
                  <button
                    onClick={() => openDetail(log.id)}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-2 text-xs font-medium text-white transition hover:bg-orange-600"
                  >
                    {log.category === "ALL_WORKING_TOOLS" ? <LinkIcon size={13} /> : <KeyRound size={13} />}
                    {log.category === "ALL_WORKING_TOOLS" ? "View Link" : "View Login"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DETAIL / CREDENTIALS MODAL */}
      {detailOpen && (
        <div
          className="purchase-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={closeDetail}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="purchase-modal-panel max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#0f172a] p-6"
          >
            {detailLoading && (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
              </div>
            )}

            {!detailLoading && selected && (
              <>
                <div className="flex items-start gap-3">
                  <img
                    src={categoryImage(selected.category, selected.platform)}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-lg font-semibold text-gray-900 dark:text-white">
                      {selected.category === "ALL_WORKING_TOOLS"
                        ? selected.username || "Working Tool"
                        : selected.username
                          ? `@${selected.username}`
                          : purchaseTitle(selected)}
                    </h3>
                    <p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">
                      {CATEGORY_LABELS[selected.category] ?? selected.platform}
                      {selected.country ? ` · ${selected.country}` : ""}
                    </p>
                  </div>

                  <button
                    onClick={closeDetail}
                    className="rounded-lg p-1.5 text-gray-500 dark:text-zinc-400 transition hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="mt-3 rounded-lg bg-orange-500/10 px-3 py-2 text-xs font-medium text-orange-400">
                  {selected.category === "ALL_WORKING_TOOLS"
                    ? "This tool link belongs to you. Keep it private."
                    : "These credentials belong to you. Keep them private — anyone with this info can access the account."}
                </div>

                <div className="mt-5">
                  {(() => {
                    const rows = buildCredentialRows(selected);

                    if (rows.length === 0) {
                      return (
                        <p className="py-6 text-center text-sm text-gray-400 dark:text-zinc-500">
                          No credentials found. Contact support if this looks wrong.
                        </p>
                      );
                    }

                    return (
                      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-xs font-medium text-gray-400 dark:text-zinc-500">
                            {selected.category === "ALL_WORKING_TOOLS" ? "Tool Details" : "Account Details"}
                          </p>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setRevealed((r) => !r)}
                              title={revealed ? "Hide all" : "Show all"}
                              className="rounded-lg p-2 text-gray-500 dark:text-zinc-400 transition hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white"
                            >
                              {revealed ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>

                            <button
                              onClick={() => copyAll(rows)}
                              title="Copy all"
                              className="rounded-lg p-2 text-gray-500 dark:text-zinc-400 transition hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white"
                            >
                              {copiedLabel === "ALL" ? <Check size={15} className="text-green-400" /> : <Copy size={15} />}
                            </button>
                          </div>
                        </div>

                        <div className="divide-y divide-gray-200 dark:divide-zinc-800">
                          {rows.map((row) => {
                            const hidden = !revealed;
                            const masked = "•".repeat(Math.min(row.value.length, 32));

                            return (
                              <div
                                key={row.label}
                                className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                              >
                                <div className="w-28 shrink-0">
                                  <p className="text-xs font-medium text-gray-500 dark:text-zinc-400">
                                    {row.label}
                                  </p>
                                </div>

                                <p className="flex-1 break-all font-mono text-sm leading-5 text-gray-800 dark:text-zinc-200">
                                  {hidden ? masked : row.value}
                                </p>

                                <button
                                  onClick={() => copyValue(row.label, row.value)}
                                  title={`Copy ${row.label}`}
                                  className="shrink-0 rounded-lg p-1.5 text-gray-400 dark:text-zinc-500 transition hover:bg-gray-200 dark:hover:bg-zinc-700 hover:text-gray-900 dark:hover:text-white"
                                >
                                  {copiedLabel === row.label ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {selected.notes && (
                    <div className="mt-3 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 p-4">
                      <p className="mb-1 text-xs font-medium text-gray-400 dark:text-zinc-500">Notes</p>
                      <p className="text-sm text-gray-800 dark:text-zinc-200">{selected.notes}</p>
                    </div>
                  )}
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    onClick={closeDetail}
                    className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-orange-600"
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
