'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import { usePlaceBoostingOrder } from '@/hooks/useBoosting';
import { quoteBoostingOrder } from '@/services/boosting';

import type {
  BoostingOrderResult,
  BoostingProviderId,
  BoostingQuote,
  BoostingService,
  CreateBoostingOrderPayload,
} from '@/types/boosting';

const MAX_BOOSTING_RATE_PER_1000_NGN = 5_000;

/* ------------------------------------------------------------------ */
/*                     SERVICE-TYPE FIELD RULES                       */
/* ------------------------------------------------------------------ */

type FieldKey =
  | 'comments'
  | 'usernames'
  | 'hashtags'
  | 'hashtag'
  | 'username'
  | 'media'
  | 'keywords'
  | 'groups'
  | 'runs'
  | 'interval'
  | 'answerNumber'
  | 'country'
  | 'device'
  | 'typeOfTraffic'
  | 'googleKeyword'
  | 'referringUrl'
  | 'delay'
  | 'posts'
  | 'oldPosts';

interface FieldSpec {
  key: FieldKey;
  label: string;
  hint?: string;
  kind: 'text' | 'textarea' | 'number';
  required?: boolean;
}

const TEXTAREA_TYPES: Record<string, FieldSpec> = {
  'custom comments': {
    key: 'comments',
    label: 'Comments',
    hint: 'One comment per line. The number of lines is the quantity you pay for.',
    kind: 'textarea',
    required: true,
  },
  'custom comments package': {
    key: 'comments',
    label: 'Comments',
    hint: 'One comment per line.',
    kind: 'textarea',
    required: true,
  },
  'mentions custom list': {
    key: 'usernames',
    label: 'Usernames',
    hint: 'One username per line.',
    kind: 'textarea',
    required: true,
  },
  'mentions with hashtags': {
    key: 'hashtags',
    label: 'Hashtags',
    hint: 'One hashtag per line.',
    kind: 'textarea',
    required: true,
  },
  'comment replies': {
    key: 'usernames',
    label: 'Usernames',
    hint: 'One username per line.',
    kind: 'textarea',
    required: true,
  },
  'invites from groups': {
    key: 'groups',
    label: 'Group links',
    hint: 'One group link per line.',
    kind: 'textarea',
    required: true,
  },
};

/** Extra inputs beyond link/quantity/comments, keyed by lowercase type. */
function extraFieldsFor(type: string): FieldSpec[] {
  const t = type.toLowerCase();
  const fields: FieldSpec[] = [];

  if (t === 'mentions with hashtag') {
    fields.push({ key: 'hashtag', label: 'Hashtag', kind: 'text', required: true });
  }

  if (t === 'mentions user followers') {
    fields.push({ key: 'username', label: 'Username', kind: 'text', required: true });
  }

  if (t === 'mentions media likers') {
    fields.push({ key: 'media', label: 'Media URL', kind: 'text', required: true });
  }

  if (t === 'seo') {
    fields.push(
      { key: 'keywords', label: 'Keywords', hint: 'One keyword per line.', kind: 'textarea', required: true },
      { key: 'googleKeyword', label: 'Google keyword', kind: 'text' },
      { key: 'country', label: 'Country code', hint: 'e.g. NG, US', kind: 'text' },
      { key: 'referringUrl', label: 'Referring URL', kind: 'text' },
    );
  }

  if (t === 'subscriptions') {
    fields.push(
      { key: 'username', label: 'Username / channel', kind: 'text', required: true },
      { key: 'runs', label: 'Runs', hint: 'Leave blank to use the supplier default.', kind: 'number' },
      { key: 'interval', label: 'Interval (minutes)', hint: 'Leave blank to use the supplier default.', kind: 'number' },
    );
  }

  if (t === 'poll') {
    fields.push({ key: 'answerNumber', label: 'Answer number', kind: 'number', required: true });
  }

  if (t === 'web traffic') {
    fields.push(
      { key: 'country', label: 'Country code', kind: 'text' },
      { key: 'device', label: 'Device (1 desktop / 2 mobile)', kind: 'number' },
      { key: 'typeOfTraffic', label: 'Traffic type (1 direct / 2 referral / 3 search)', kind: 'number' },
    );
  }

  if (t === 'package' || t === 'custom comments package') {
    fields.push({ key: 'posts', label: 'Posts per package', kind: 'number' });
  }

  return fields;
}

function targetLinkPlaceholder(service: BoostingService): string {
  const text = `${service.category} ${service.name}`.toLowerCase();

  if (text.includes('instagram')) return 'https://instagram.com/p/… or @username';
  if (text.includes('facebook')) return 'https://facebook.com/…';
  if (text.includes('youtube')) return 'https://youtube.com/watch?v=… or channel URL';
  if (text.includes('tiktok')) return 'https://tiktok.com/@username/video/…';
  if (text.includes('twitter') || /\bx\b/.test(text)) return 'https://x.com/…';
  if (text.includes('spotify')) return 'https://open.spotify.com/…';
  if (text.includes('telegram')) return 'https://t.me/… or @username';
  if (text.includes('linkedin')) return 'https://linkedin.com/…';
  if (text.includes('twitch')) return 'https://twitch.tv/…';
  if (text.includes('snapchat')) return 'https://snapchat.com/…';
  if (text.includes('discord')) return 'https://discord.gg/…';
  if (text.includes('website') || text.includes('traffic')) return 'Enter the website URL';

  return 'Paste the target URL or username';
}

/* ------------------------------------------------------------------ */

interface Props {
  provider: BoostingProviderId;
  service: BoostingService;
  packageTitle: string;
  onClose: () => void;
  onPlaced: () => void;
  inline?: boolean;
}

export default function ServiceOrderModal({
  provider,
  service,
  packageTitle,
  onClose,
  onPlaced,
  inline = false,
}: Props) {
  const [link, setLink] = useState('');
  const [quantity, setQuantity] = useState<number>(service.min);
  const [extras, setExtras] = useState<Record<string, string>>({});

  const [quote, setQuote] = useState<BoostingQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<BoostingOrderResult | null>(null);

  const { submitting, error, submit, reset } = usePlaceBoostingOrder();
  const idempotencyKey = useRef<string | undefined>(undefined);

  const textareaSpec = TEXTAREA_TYPES[service.type.toLowerCase()];
  const extraFields = useMemo(() => extraFieldsFor(service.type), [service.type]);

  /* ---- live price -------------------------------------------- */
  useEffect(() => {
    let cancelled = false;
    setQuoting(true);
    setQuote(null);
    setQuoteError(null);

    const timer = setTimeout(async () => {
      try {
        const priced = await quoteBoostingOrder({
          provider,
          serviceId: service.id,
          ...(service.requiresQuantity ? { quantity } : {}),
          ...(textareaSpec?.key === 'comments'
            ? { comments: extras.comments ?? '' }
            : {}),
        });

        if (!cancelled) {
          if (priced.pricePer1000Ngn > MAX_BOOSTING_RATE_PER_1000_NGN) {
            setQuote(null);
            setQuoteError('The current rate exceeds ₦5,000 per 1,000 units. Choose another package or refresh the catalogue.');
          } else {
            setQuote(priced);
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(
            err?.response?.data?.message ?? 'Could not price this order yet.',
          );
        }
      } finally {
        if (!cancelled) setQuoting(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [provider, service, quantity, extras.comments, textareaSpec?.key, service.requiresQuantity]);

  /* ---- submit ------------------------------------------------ */
  const handleSubmit = async () => {
    const payload: CreateBoostingOrderPayload = {
      provider,
      serviceId: service.id,
      link: link.trim(),
      ...(service.requiresQuantity ? { quantity } : {}),
    };

    if (textareaSpec) {
      (payload as any)[textareaSpec.key] = extras[textareaSpec.key] ?? '';
    }

    for (const field of extraFields) {
      const raw = extras[field.key];

      if (raw === undefined || raw === '') continue;

      (payload as any)[field.key] =
        field.kind === 'number' ? Number(raw) : raw;
    }

    const outcome = await submit(payload, idempotencyKey.current);

    idempotencyKey.current = outcome.idempotencyKey;

    if (outcome.ok) {
      reset();
      onPlaced();
      setPlaced(outcome.result);
    }
  };

  const disabled =
    submitting ||
    quoting ||
    !quote ||
    Boolean(quoteError) ||
    !link.trim() ||
    (service.requiresQuantity &&
      (!quantity || quantity < service.min || quantity > service.max));

  /* ---- success screen ---------------------------------------- */
  if (placed) {
    const order = placed.order;

    return (
      <div className={inline ? 'w-full' : 'fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4'}>
        <div className={inline ? 'w-full rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm dark:border-slate-800 dark:bg-[#0a1725]' : 'w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-[#0a1725] sm:rounded-2xl'}>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15">
            <svg viewBox="0 0 24 24" className="h-6 w-6 fill-emerald-400">
              <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />
            </svg>
          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">Order placed</h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {packageTitle}
          </p>

          <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071321] p-4 text-left">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Charged</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                ₦{Number(placed.chargedNgn).toLocaleString()}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-slate-500">Quantity</span>
              <span className="text-slate-700 dark:text-slate-200">
                {order.quantity.toLocaleString()}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-slate-500">Provider order</span>
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
                {order.providerOrderId ? `#${order.providerOrderId}` : '—'}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <Link
              href={`/dashboard/boosting/orders/${order.id}`}
              className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Track this order
            </Link>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 transition hover:border-orange-300 hover:text-slate-900 dark:hover:text-white"
            >
              Keep browsing
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={inline ? 'w-full' : 'fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4'}>
      <div className={inline ? 'w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0a1725]' : 'max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0a1725] sm:rounded-2xl'}>
        {/* header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 p-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              {packageTitle}
            </p>
            <h2 className="mt-1 text-base font-semibold leading-snug text-slate-900 dark:text-white">
              Enter your target and quantity
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs text-slate-500 dark:text-slate-400 transition hover:border-orange-300 hover:text-slate-900 dark:hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* link */}
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Target link / username
            </span>
            <input
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder={targetLinkPlaceholder(service)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071321] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none transition focus:border-orange-400"
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              Service details, limits, and price are loaded from the supplier. Enter the link or username you want boosted.
            </span>
          </label>

          {/* quantity */}
          {service.requiresQuantity && (
            <label className="block">
              <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>Quantity</span>
                <span className="text-slate-500">
                  min {service.min.toLocaleString()} · max{' '}
                  {service.max.toLocaleString()}
                </span>
              </span>
              <input
                type="number"
                min={service.min}
                max={service.max}
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071321] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none transition focus:border-orange-400"
              />
              <input
                type="range"
                min={service.min}
                max={Math.min(service.max, service.min * 20)}
                step={Math.max(1, Math.floor(service.min / 10))}
                value={Math.min(Math.max(quantity, service.min), Math.min(service.max, service.min * 20))}
                onChange={(event) => setQuantity(Number(event.target.value))}
                className="mt-2 w-full accent-orange-500"
              />
            </label>
          )}

          {/* comments / usernames / hashtags */}
          {textareaSpec && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                {textareaSpec.label}
              </span>
              <textarea
                rows={5}
                value={extras[textareaSpec.key] ?? ''}
                onChange={(event) =>
                  setExtras((current) => ({
                    ...current,
                    [textareaSpec.key]: event.target.value,
                  }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071321] px-3 py-2 font-mono text-xs text-slate-900 dark:text-white outline-none transition focus:border-orange-400"
              />
              {textareaSpec.hint && (
                <span className="mt-1 block text-[11px] text-slate-500">
                  {textareaSpec.hint}
                </span>
              )}
            </label>
          )}

          {/* type-specific extras */}
          {extraFields.length > 0 && (
            <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071321] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Extra details for {service.type}
              </p>

              {extraFields.map((field) => (
                <label key={field.key} className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    {field.label}
                    {!field.required && <span className="ml-1 font-normal text-slate-400">(optional)</span>}
                  </span>

                  {field.kind === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={extras[field.key] ?? ''}
                      onChange={(event) =>
                        setExtras((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071321] px-3 py-2 font-mono text-xs text-slate-900 dark:text-white outline-none focus:border-orange-400"
                    />
                  ) : (
                    <input
                      type={field.kind === 'number' ? 'number' : 'text'}
                      value={extras[field.key] ?? ''}
                      onChange={(event) =>
                        setExtras((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071321] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-orange-400"
                    />
                  )}

                  {field.hint && (
                    <span className="mt-1 block text-[11px] text-slate-500">
                      {field.hint}
                    </span>
                  )}
                </label>
              ))}
            </div>
          )}

          {/* price */}
          <div className="rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-orange-700 dark:text-orange-200">
                You pay
              </span>
              <span className="text-2xl font-bold text-slate-900 dark:text-white">
                  {quoting
                  ? 'Updating…'
                  : quote
                    ? `₦${quote.priceNgn.toLocaleString()}`
                    : '—'}
              </span>
            </div>

            {quote && (
              <p className="mt-1 text-right text-[11px] text-orange-700/70 dark:text-orange-200/70">
                {quote.quantity.toLocaleString()} units · ₦
                {quote.pricePer1000Ngn.toLocaleString()} per 1,000
              </p>
            )}

            <p className="mt-2 text-[11px] text-orange-800/70 dark:text-orange-100/70">
              {service.requiresQuantity
                ? 'The total recalculates automatically when you change quantity. Small orders may remain at the minimum charge.'
                : 'This supplier-defined package has a fixed quantity and price.'}
            </p>

            {quoteError && (
              <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">{quoteError}</p>
            )}
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={handleSubmit}
            className="w-full rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting
              ? 'Paying from wallet…'
              : quote
                ? `Pay ₦${quote.priceNgn.toLocaleString()} from wallet`
                : 'Calculating price…'}
          </button>

          <p className="text-center text-[11px] text-slate-500">
            Charged from your wallet. If the provider rejects the order you are
            refunded automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
