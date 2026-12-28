"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Calendar,
  Users,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  BadgeCheck,
  MapPin,
  Minus,
  Plus,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import { SocialLog } from "@/types/social-log";
import PurchaseButton from "./PurchaseButton";
import {
  CATEGORY_LABELS,
  INSTAGRAM_SUBTYPE_LABELS,
  VPN_TYPE_LABELS,
  TUTORIAL_TYPE_LABELS,
  WEBSITE_TYPE_LABELS,
} from "./SocialLogCard";

interface Props {
  log: SocialLog | null;
  open: boolean;
  loading?: boolean;
  /** Total units currently available in this log's category — drives the
      quantity stepper's max and the "N in stock" badge. Defaults to 1
      (just this unit) if the caller doesn't have the full count handy. */
  availableCount?: number;
  onClose: () => void;
  /** Now takes how many units to buy — the caller resolves that into
      actual unit ids and loops the purchase call, since there's no
      batch-purchase endpoint on the backend. */
  onPurchase: (id: string, quantity: number) => void;
}

function Feature({ value, label }: { value: boolean; label: string }) {
  return (
    <div className="flex items-center justify-between gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
      {value ? (
        <CheckCircle2 size={16} className="shrink-0 text-green-500" />
      ) : (
        <XCircle size={16} className="shrink-0 text-red-500" />
      )}
    </div>
  );
}

export default function SocialLogDetails({
  log,
  open,
  loading,
  availableCount = 1,
  onClose,
  onPurchase,
}: Props) {
  const [quantity, setQuantity] = useState(1);
  const [showFullDetails, setShowFullDetails] = useState(false);

  // Reset quantity and collapse details whenever a different log is opened.
  useEffect(() => {
    setQuantity(1);
    setShowFullDetails(false);
  }, [log?.id]);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const visible = open && !!log;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!visible || !dialog) return;

    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!open || !log) return null;

  const maxQuantity = Math.max(1, availableCount);
  const categoryLabel = CATEGORY_LABELS[log.category] ?? log.platform;
  const hasCountry = !!log.country;
  const hasFollowers = typeof log.followers === "number" && log.followers > 0;

  // Sub-type line — surfaces the specific variant within the heading.
  const subTypeLabel =
    log.instagramSubType ? INSTAGRAM_SUBTYPE_LABELS[log.instagramSubType]
    : log.vpnType ? VPN_TYPE_LABELS[log.vpnType]
    : log.tutorialType ? TUTORIAL_TYPE_LABELS[log.tutorialType]
    : log.websiteType ? WEBSITE_TYPE_LABELS[log.websiteType]
    : log.pageType ? null  // page type shown elsewhere
    : log.platform === "TEXTPLUS" ? "TextPlus"
    : log.platform === "NEXTPLUS" ? "NextPlus"
    : null;

  const statCount = 1 + (hasCountry ? 1 : 0) + (hasFollowers ? 1 : 0);
  const statGridClass =
    statCount === 3 ? "grid-cols-3" : statCount === 2 ? "grid-cols-2" : "grid-cols-1";

  const unitPrice = Number(log.price) || 0;
  const totalPrice = unitPrice * quantity;

  function decrement() {
    setQuantity((q) => Math.max(1, q - 1));
  }
  function increment() {
    setQuantity((q) => Math.min(maxQuantity, q + 1));
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="social-log-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto max-h-[85vh] w-[calc(100%_-_1.5rem)] max-w-xl overflow-hidden [@media(max-height:500px)]:overflow-y-auto overscroll-contain rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm open:flex open:flex-col supports-[height:100dvh]:max-h-[85dvh] dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
    >
      <header className="sticky top-0 z-10 flex shrink-0 bg-white dark:bg-zinc-950 items-center gap-2.5 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-orange-100 text-orange-700">
          {log.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin-supplied image URL
            <img src={log.image} alt="" className="size-full object-cover" />
          ) : (
            <ShieldCheck size={20} aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="social-log-heading" className="truncate text-sm font-bold">{categoryLabel}</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">{maxQuantity} in stock</p>
        </div>
        <button
          type="button"
          aria-label="Close details"
          onClick={onClose}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 transition-colors hover:bg-zinc-200 focus-visible:outline-orange-500 dark:bg-zinc-800 dark:hover:bg-zinc-700"
        >
          <X size={18} />
        </button>
      </header>

      <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain [@media(max-height:500px)]:flex-none [@media(max-height:500px)]:overflow-visible">
        <div className="space-y-4 p-4 wrap-anywhere sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-bold leading-6">{log.username}</h3>
              {subTypeLabel && (
                <p className="mt-0.5 text-xs font-medium text-orange-700 dark:text-orange-400">{subTypeLabel}</p>
              )}
            </div>
            {log.verified && (
              <span className="flex items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-700 dark:bg-green-500/15 dark:text-green-400">
                <BadgeCheck size={14} />
                Verified
              </span>
            )}
          </div>

          {/* Description — now leads, right after the title.
              Falls back to a generic line when the admin didn't write one. */}
          <p className="whitespace-pre-line text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            {log.description?.trim() || "Premium aged account."}
          </p>

          {/* Full details toggle — stats + feature badges are collapsed
              behind this so the description is what people see first. */}
          <div>
            <button
              type="button"
              aria-expanded={showFullDetails}
              onClick={() => setShowFullDetails((v) => !v)}
              className="flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm! font-semibold! text-zinc-700 transition hover:border-orange-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-500"
            >
              <span>{showFullDetails ? "Hide full details" : "View full details"}</span>
              {showFullDetails ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {showFullDetails && (
              <div className="mt-2 space-y-3">
                {/* Stats — only shown when meaningful for this category */}
                <div className={`grid gap-2 text-sm ${statGridClass}`}>
                  {hasCountry && (
                    <div className="rounded-lg bg-zinc-100 p-2 dark:bg-zinc-900">
                      <MapPin size={16} className="mb-1 text-orange-500" />
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">Country</p>
                      <p className="font-semibold text-zinc-900 dark:text-white">{log.country}</p>
                    </div>
                  )}

                  <div className="rounded-lg bg-zinc-100 p-2 dark:bg-zinc-900">
                    <Calendar size={16} className="mb-1 text-orange-500" />
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">Age</p>
                    <p className="font-semibold text-zinc-900 dark:text-white">{log.age} mo</p>
                  </div>

                  {hasFollowers && (
                    <div className="rounded-lg bg-zinc-100 p-2 dark:bg-zinc-900">
                      <Users size={16} className="mb-1 text-orange-500" />
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">Followers</p>
                      <p className="font-semibold text-zinc-900 dark:text-white">
                        {log.followers!.toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>

                {/* Features */}
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-zinc-900 dark:text-white">Account Features</h3>
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2">
                    <Feature label="Email Attached" value={log.emailAttached} />
                    <Feature label="Phone Attached" value={log.phoneAttached} />
                    <Feature label="2FA Enabled" value={log.twoFactor} />
                    <Feature label="Original Email" value={log.ogEmail} />
                    <Feature label="Verified" value={log.verified} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quantity selector */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Quantity</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={decrement}
                  disabled={quantity <= 1}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-300 text-zinc-600 transition hover:border-orange-400 hover:text-orange-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300"
                >
                  <Minus size={16} />
                </button>

                <span className="w-8 text-center text-lg font-bold text-zinc-900 dark:text-white">
                  {quantity}
                </span>

                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={increment}
                  disabled={quantity >= maxQuantity}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-300 text-zinc-600 transition hover:border-orange-400 hover:text-orange-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Live price breakdown */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-zinc-200 pt-2 dark:border-zinc-800">
              <span className="text-sm text-zinc-500">
                ₦{unitPrice.toLocaleString()} × {quantity}
              </span>
              <span className="text-base font-bold text-orange-600 dark:text-orange-400">
                ₦{totalPrice.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>
      <footer className="shrink-0 border-t border-zinc-200 p-2 dark:border-zinc-800">
        <PurchaseButton
          compact
          loading={loading}
          price={totalPrice}
          onPurchase={() => onPurchase(log.id, quantity)}
        />
      </footer>
    </dialog>
  );
}
