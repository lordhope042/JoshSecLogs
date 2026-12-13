'use client';

import { useEffect, useMemo, useState } from 'react';

import {
  createBoostingOrder,
  newIdempotencyKey,
  quoteBoostingOrder,
} from '@/services/boosting';
import type {
  BoostingProviderId,
  BoostingService,
  BoostingQuote,
} from '@/types/boosting';

const MAX_TARGETS = 25;
const MAX_BOOSTING_RATE_PER_1000_NGN = 5_000;

type FailedTarget = { link: string; message: string };
type BatchResult = { succeeded: number; chargedNgn: number; failed: FailedTarget[] };

interface Props {
  provider: BoostingProviderId;
  service: BoostingService;
  packageTitle: string;
  onClose: () => void;
  onPlaced: () => void;
  inline?: boolean;
}

export default function MassOrderModal({
  provider,
  service,
  packageTitle,
  onClose,
  onPlaced,
  inline = false,
}: Props) {
  const [targetsText, setTargetsText] = useState('');
  const [quantity, setQuantity] = useState<number>(service.min);
  const [quote, setQuote] = useState<BoostingQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<BatchResult | null>(null);

  const targets = useMemo(
    () => Array.from(new Set(targetsText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))),
    [targetsText],
  );

  const quantityValid =
    !service.requiresQuantity ||
    (Number.isInteger(quantity) && quantity >= service.min && quantity <= service.max);

  useEffect(() => {
    let cancelled = false;
    setQuote(null);
    setQuoteError(null);

    if (!quantityValid) {
      setQuoting(false);
      return () => {
        cancelled = true;
      };
    }

    setQuoting(true);
    const timer = setTimeout(async () => {
      try {
        const nextQuote = await quoteBoostingOrder({
          provider,
          serviceId: service.id,
          ...(service.requiresQuantity ? { quantity } : {}),
        });
        if (!cancelled) {
          if (nextQuote.pricePer1000Ngn > MAX_BOOSTING_RATE_PER_1000_NGN) {
            setQuote(null);
            setQuoteError('The current rate exceeds ₦5,000 per 1,000 units. Choose another package or refresh the catalogue.');
          } else {
            setQuote(nextQuote);
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setQuoteError(err?.response?.data?.message ?? 'Could not calculate the price.');
        }
      } finally {
        if (!cancelled) setQuoting(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [provider, service.id, service.requiresQuantity, quantity, quantityValid]);

  const estimatedTotal = (quote?.priceNgn ?? 0) * targets.length;
  const canSubmit =
    !submitting &&
    !result &&
    Boolean(quote) &&
    !quoteError &&
    targets.length > 0 &&
    targets.length <= MAX_TARGETS &&
    quantityValid;

  const updateTargets = (value: string) => {
    setTargetsText(value);
    setResult(null);
    setProgress(0);
  };

  const updateQuantity = (value: number) => {
    setQuantity(value);
    setResult(null);
    setProgress(0);
  };

  const placeMassOrder = async () => {
    if (!quote || !canSubmit) return;

    setSubmitting(true);
    setResult(null);
    setProgress(0);

    let succeeded = 0;
    let chargedNgn = 0;
    const failed: FailedTarget[] = [];

    for (const [index, link] of targets.entries()) {
      try {
        const response = await createBoostingOrder(
          {
            provider,
            serviceId: service.id,
            link,
            ...(service.requiresQuantity ? { quantity } : {}),
          },
          newIdempotencyKey(),
        );
        if (!response.success) throw new Error(response.message || 'Order failed.');
        succeeded += 1;
        chargedNgn += Number(response.chargedNgn) || Number(response.order?.sellingPriceNgn) || 0;
      } catch (err: any) {
        failed.push({
          link,
          message: err?.response?.data?.message ?? err?.message ?? 'Order failed.',
        });
      } finally {
        setProgress(index + 1);
      }
    }

    setResult({ succeeded, chargedNgn, failed });
    setSubmitting(false);
    if (succeeded > 0) onPlaced();
  };

  return (
    <div className={inline ? 'w-full' : 'fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4'}>
      <div className={inline ? 'w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0a1725]' : 'max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0a1725] sm:rounded-2xl'}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              Mass order
            </p>
            <h2 className="mt-1 text-base font-semibold leading-snug text-slate-900 dark:text-white">
              {packageTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-500 transition hover:border-orange-300 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:text-slate-400 dark:hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="space-y-4 p-5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target links <span className="font-normal text-slate-500">(one per line)</span>
            </span>
            <textarea
              rows={7}
              value={targetsText}
              onChange={(event) => updateTargets(event.target.value)}
              disabled={submitting}
              placeholder={'https://instagram.com/example1\nhttps://instagram.com/example2'}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-orange-400 disabled:opacity-60 dark:border-slate-700 dark:bg-[#071321] dark:text-white"
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              One package and quantity will be used for every link. Up to {MAX_TARGETS} links.
              {' '}Repeated links count once.
              {targets.length > 0 && ` ${targets.length} unique target${targets.length === 1 ? '' : 's'}.`}
            </span>
          </label>

          {service.requiresQuantity ? (
            <label className="block">
              <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>Quantity per target</span>
                <span className="text-slate-500">min {service.min.toLocaleString()} · max {service.max.toLocaleString()}</span>
              </span>
              <input
                type="number"
                min={service.min}
                max={service.max}
                step={1}
                value={quantity}
                onChange={(event) => updateQuantity(Number(event.target.value))}
                disabled={submitting}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-orange-400 disabled:opacity-60 dark:border-slate-700 dark:bg-[#071321] dark:text-white"
              />
            </label>
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              This is a fixed package. One package will be ordered for each target.
            </p>
          )}

          <div className="rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-medium text-orange-700 dark:text-orange-200">Estimated total</span>
              <span className="text-xl font-bold text-slate-900 dark:text-white">
                {quoting ? 'Updating…' : quote ? `₦${estimatedTotal.toLocaleString()}` : '—'}
              </span>
            </div>
            {quote && (
              <p className="mt-1 text-right text-[11px] text-orange-700/80 dark:text-orange-200/80">
                ₦{quote.priceNgn.toLocaleString()} per target × {targets.length}
              </p>
            )}
            <p className="mt-2 text-[11px] text-orange-800/80 dark:text-orange-100/80">
              Each link is a separate wallet order. Some may succeed if others fail.
            </p>
            {quoteError && <p className="mt-2 text-[11px] text-rose-700 dark:text-rose-300">{quoteError}</p>}
            {!quantityValid && <p className="mt-2 text-[11px] text-rose-700 dark:text-rose-300">Enter a valid quantity within the package limits.</p>}
            {targets.length > MAX_TARGETS && <p className="mt-2 text-[11px] text-rose-700 dark:text-rose-300">Reduce this batch to {MAX_TARGETS} links or fewer.</p>}
          </div>

          {submitting && (
            <p className="text-center text-xs text-slate-500">Placing order {progress + 1} of {targets.length}…</p>
          )}

          {result && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-[#071321]">
              <p className="font-semibold text-slate-900 dark:text-white">
                Placed {result.succeeded} order{result.succeeded === 1 ? '' : 's'} · charged ₦{result.chargedNgn.toLocaleString()}
                {result.failed.length > 0 ? ` · ${result.failed.length} failed` : ''}
              </p>
              {result.failed.slice(0, 4).map((row, index) => (
                <p key={`${row.link}-${index}`} className="mt-1 break-all text-rose-700 dark:text-rose-300">
                  {row.link}: {row.message}
                </p>
              ))}
              {result.failed.length > 4 && <p className="mt-1 text-slate-500">And {result.failed.length - 4} more failed target(s).</p>}
            </div>
          )}

          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void placeMassOrder()}
            className="w-full rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting
              ? `Placing ${progress}/${targets.length}…`
              : result
                ? 'Batch complete'
                : quote
                  ? `Place ${targets.length || ''} mass order${targets.length === 1 ? '' : 's'}${targets.length ? ` · ₦${estimatedTotal.toLocaleString()}` : ''}`
                  : 'Calculating price…'}
          </button>
        </div>
      </div>
    </div>
  );
}
