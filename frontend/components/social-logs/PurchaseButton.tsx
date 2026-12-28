"use client";

import {
  ArrowRight,
  Loader2,
  ShoppingCart,
} from "lucide-react";

interface Props {
  price: number;
  loading?: boolean;
  compact?: boolean;
  onPurchase: () => void;
}

export default function PurchaseButton({
  price,
  loading = false,
  compact = false,
  onPurchase,
}: Props) {
  if (compact) {
    return (
      <button
        type="button"
        disabled={loading}
        onClick={onPurchase}
        className="flex min-h-11 w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl bg-orange-500 px-3 py-2 text-sm! font-bold! text-white transition-colors hover:bg-orange-600 focus-visible:outline-orange-500 disabled:cursor-not-allowed disabled:opacity-70"
      >
        <span className="flex items-center gap-2">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <ShoppingCart size={16} />}
          {loading ? "Processing Purchase..." : "Buy Account"}
        </span>
        <span className="wrap-anywhere tabular-nums">₦{price.toLocaleString()}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={loading}
      onClick={onPurchase}
      className="
        group mt-5 w-full overflow-hidden
        rounded-xl
        bg-gradient-to-r
        from-orange-500
        to-orange-600
        p-[1px]
        transition-all
        duration-300

        hover:-translate-y-1
        hover:shadow-2xl
        hover:shadow-orange-500/30

        disabled:cursor-not-allowed
        disabled:opacity-70
        disabled:hover:translate-y-0
      "
    >
      <div
        className="
          flex flex-col items-stretch gap-3
          rounded-xl
          bg-gradient-to-r
          from-orange-500
          to-orange-600
          px-4 py-3
          sm:flex-row sm:items-center sm:justify-between
        "
      >
        <div className="flex items-center gap-3">
          <div
            className="
              flex h-9 w-9
              items-center justify-center
              rounded-lg
              bg-white/15
              backdrop-blur
            "
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <ShoppingCart
                size={18}
                className="transition-transform duration-300 group-hover:scale-110"
              />
            )}
          </div>

          <div className="text-left">
            <p className="text-[10px] uppercase tracking-wider text-orange-100">
              Secure Checkout
            </p>
            <h3 className="text-base font-bold">
              {loading ? "Processing Purchase..." : "Buy Account"}
            </h3>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-orange-100">
              Total
            </p>
            <p className="text-xl font-extrabold">
              ₦{price.toLocaleString()}
            </p>
          </div>

          {!loading && (
            <ArrowRight
              size={18}
              className="transition-transform duration-300 group-hover:translate-x-1"
            />
          )}
        </div>
      </div>
    </button>
  );
}
