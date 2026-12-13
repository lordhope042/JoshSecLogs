'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import MassOrderModal from '@/components/boosting/MassOrderModal';
import ServiceOrderModal from '@/components/boosting/ServiceOrderModal';
import { useBoostingCatalogue } from '@/hooks/useBoosting';
import type { BoostingService } from '@/types/boosting';

const PLATFORM_RULES: Array<{ label: string; pattern: RegExp }> = [
  { label: 'Instagram', pattern: /instagram|\binsta\b/i },
  { label: 'Facebook', pattern: /facebook|\bfb\b/i },
  { label: 'WhatsApp', pattern: /whatsapp/i },
  { label: 'YouTube', pattern: /youtube/i },
  { label: 'X (Twitter)', pattern: /twitter|\bx\s*(?:\(twitter\))?\b/i },
  { label: 'Spotify', pattern: /spotify/i },
  { label: 'TikTok', pattern: /tiktok|tik\s*tok/i },
  { label: 'LinkedIn', pattern: /linkedin/i },
  { label: 'Google', pattern: /google|google\s*maps|business\s*profile/i },
  { label: 'Telegram', pattern: /telegram/i },
  { label: 'Discord', pattern: /discord/i },
  { label: 'Snapchat', pattern: /snapchat/i },
  { label: 'Twitch', pattern: /twitch/i },
  { label: 'Website Traffic', pattern: /website\s*traffic|web\s*traffic|site\s*visits/i },
  { label: 'Reviews', pattern: /reviews?|ratings?/i },
];

const HIDDEN_PLATFORM_LABELS = new Set([
  'Spotify',
  'LinkedIn',
  'Google',
  'Discord',
  'Website Traffic',
  'Reviews',
]);
const HIDDEN_REVIEW_SERVICE_PATTERN = /\b(?:reviews?|ratings?)\b/i;

const PLATFORM_OPTIONS = [
  { label: 'Instagram', symbol: '◎' },
  { label: 'Facebook', symbol: 'f' },
  { label: 'YouTube', symbol: '▶' },
  { label: 'X (Twitter)', symbol: 'X' },
  { label: 'Spotify', symbol: '≋' },
  { label: 'TikTok', symbol: '♪' },
  { label: 'LinkedIn', symbol: 'in' },
  { label: 'Google', symbol: 'G' },
  { label: 'Telegram', symbol: '➤' },
  { label: 'WhatsApp', symbol: '◉' },
  { label: 'Discord', symbol: '◉' },
  { label: 'Snapchat', symbol: 'S' },
  { label: 'Twitch', symbol: '▣' },
  { label: 'Website Traffic', symbol: '◎' },
  { label: 'Reviews', symbol: '☆' },
  { label: 'Others', symbol: '+' },
  { label: 'Everything', symbol: '≡' },
].filter(({ label }) => !HIDDEN_PLATFORM_LABELS.has(label));

const BOOST_TYPE_RULES: Array<{ label: string; pattern: RegExp }> = [
  { label: 'Subscribers', pattern: /subscribers?|channel\s*subs/i },
  { label: 'Followers', pattern: /followers?/i },
  { label: 'Reactions', pattern: /reactions?|\b(?:love|care|wow|haha|sad|angry)\s+(?:reactions?|emojis?)\b/i },
  { label: 'Likes', pattern: /likes?|hearts?/i },
  { label: 'Views', pattern: /views?|plays?|watch[\s-]*time|impressions?/i },
  { label: 'Comments', pattern: /comments?|replies|responses?/i },
  { label: 'Shares / reposts', pattern: /shares?|reposts?|retweets?/i },
  { label: 'Saves', pattern: /saves?|bookmarks?/i },
  { label: 'Members', pattern: /members?|group\s*joins?/i },
  { label: 'Live viewers', pattern: /live\s*(?:stream\s*)?viewers?/i },
];

const BOOST_TYPE_ORDER = ['Followers', 'Likes', 'Reactions', 'Views', 'Subscribers', 'Comments', 'Shares / reposts', 'Live viewers', 'Members', 'Saves'];
const TARGET_TYPE_ORDER = ['Page', 'Profile / account', 'Channel', 'Group', 'Post / video'];
const REACTION_OPTIONS = [
  { value: 'Like', emoji: '👍' },
  { value: 'Love', emoji: '❤️' },
  { value: 'Care', emoji: '🥰' },
  { value: 'Wow', emoji: '😮' },
  { value: 'Haha', emoji: '😂' },
  { value: 'Sad', emoji: '😢' },
  { value: 'Angry', emoji: '😡' },
  { value: 'Other reaction', emoji: '✨' },
];

function reactionFor(service: BoostingService): string {
  const text = `${service.category} ${service.name} ${service.type}`;
  const patterns: Record<string, RegExp> = {
    Like: /\b(?:likes?|thumbs?\s*up)\b/i,
    Love: /\blove\b/i,
    Care: /\bcare\b/i,
    Wow: /\bwow\b/i,
    Haha: /\b(?:haha|laugh(?:ter)?)\b/i,
    Sad: /\bsad\b/i,
    Angry: /\b(?:angry|anger)\b/i,
  };
  return REACTION_OPTIONS.find(({ value }) =>
    value !== 'Other reaction' && patterns[value]?.test(text),
  )?.value ?? 'Other reaction';
}

function platformFor(service: BoostingService): string {
  const text = `${service.category} ${service.name} ${service.type}`;
  return PLATFORM_RULES.find((row) => row.pattern.test(text))?.label ?? 'Others';
}

function boostTypeFor(service: BoostingService): string {
  const text = `${service.name} ${service.type} ${service.category}`;
  // Some panels call emoji variants "Facebook likes" rather than "reactions".
  // Treat named Facebook reaction variants as a separate reaction category.
  if (/\b(?:facebook|fb)\b/i.test(text) && /\b(?:love|care|wow|haha|sad|angry)\b/i.test(text)) {
    return 'Reactions';
  }
  return BOOST_TYPE_RULES.find((row) => row.pattern.test(text))?.label ?? 'Other';
}

function targetTypeFor(service: BoostingService): string | null {
  const text = `${service.category} ${service.name} ${service.type}`.toLowerCase();
  if (/\bpages?\b/.test(text)) return 'Page';
  if (/\b(?:profile|personal\s+account|normal\s+account|account\s+(?:followers?|likes?|views?|subscribers?))\b/.test(text)) {
    return 'Profile / account';
  }
  if (/\bchannels?\b/.test(text)) return 'Channel';
  if (/\bgroups?\b/.test(text)) return 'Group';
  if (/\b(?:posts?|videos?|reels?|stories|tweets?)\b/.test(text)) return 'Post / video';
  return null;
}

type PackageChoice = {
  service: BoostingService;
  label: 'Cheapest' | 'Mid-range' | 'Premium';
};

const MAX_PACKAGE_RATE_PER_1000_NGN = 5_000;

function curatedPackages(services: BoostingService[]): PackageChoice[] {
  // Rank real provider services only; never advertise a rate above the hard cap.
  const eligible = services.filter(
    (service) =>
      Number.isFinite(service.pricePer1000Ngn) &&
      service.pricePer1000Ngn >= 0 &&
      service.pricePer1000Ngn <= MAX_PACKAGE_RATE_PER_1000_NGN,
  );
  if (eligible.length === 0) return [];

  const sorted = [...eligible].sort(
    (a, b) =>
      a.pricePer1000Ngn - b.pricePer1000Ngn ||
      a.minPriceNgn - b.minPriceNgn ||
      a.id - b.id,
  );
  if (sorted.length === 1) return [{ service: sorted[0], label: 'Cheapest' }];
  if (sorted.length === 2) {
    return [
      { service: sorted[0], label: 'Cheapest' },
      { service: sorted[1], label: 'Premium' },
    ];
  }

  const averageRate = sorted.reduce((sum, service) => sum + service.pricePer1000Ngn, 0) / sorted.length;
  const midRange = sorted.slice(1, -1).reduce((best, candidate) =>
    Math.abs(candidate.pricePer1000Ngn - averageRate) < Math.abs(best.pricePer1000Ngn - averageRate)
      ? candidate
      : best,
  );

  return [
    { service: sorted[0], label: 'Cheapest' },
    { service: midRange, label: 'Mid-range' },
    { service: sorted[sorted.length - 1], label: 'Premium' },
  ];
}

function supportsMassOrder(service: BoostingService): boolean {
  const type = service.type.toLowerCase();
  return (
    !service.requiresComments &&
    !/(custom comments|mentions|poll|seo|web traffic|subscriptions|package)/i.test(type)
  );
}

export default function BoostingPage() {
  const {
    providers,
    provider,
    setProvider,
    activeProvider,
    services,
    loadingProviders,
    loadingServices,
    error,
    clearError,
    refreshServices,
  } = useBoostingCatalogue();

  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
  const [selectedBoostType, setSelectedBoostType] = useState<string | null>(null);
  const [selectedTargetType, setSelectedTargetType] = useState<string | null>(null);
  const [selectedReaction, setSelectedReaction] = useState<string | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<PackageChoice | null>(null);
  const [orderMode, setOrderMode] = useState<'single' | 'mass' | null>(null);
  const [placed, setPlaced] = useState(false);

  const classifiedServices = useMemo(
    () =>
      services.map((service) => ({
        service,
        platform: platformFor(service),
        boostType: boostTypeFor(service),
      })).filter(({ service, platform, boostType }) => {
        const serviceText = `${service.category} ${service.name} ${service.type}`;
        return (
          !HIDDEN_PLATFORM_LABELS.has(platform) &&
          !HIDDEN_REVIEW_SERVICE_PATTERN.test(serviceText) &&
          BOOST_TYPE_ORDER.includes(boostType)
        );
      }),
    [services],
  );

  const boostTypes = useMemo(() => {
    if (!selectedPlatform) return [];
    const present = new Set(
      classifiedServices
        .filter((row) => selectedPlatform === 'Everything' || row.platform === selectedPlatform)
        .map((row) => row.boostType),
    );
    return BOOST_TYPE_ORDER.filter((name) => present.has(name));
  }, [classifiedServices, selectedPlatform]);

  const servicesForBoost = useMemo(() =>
    classifiedServices
      .filter((row) => selectedPlatform === 'Everything' || row.platform === selectedPlatform)
      .filter((row) => row.boostType === selectedBoostType),
  [classifiedServices, selectedBoostType, selectedPlatform]);

  const targetTypes = useMemo(() => {
    const present = new Set(
      servicesForBoost
        .map(({ service }) => targetTypeFor(service))
        .filter((targetType): targetType is string => Boolean(targetType)),
    );
    const choices = TARGET_TYPE_ORDER.filter((targetType) => present.has(targetType));
    if (servicesForBoost.some(({ service }) => targetTypeFor(service) === null)) {
      choices.push('Not specified');
    }
    return choices;
  }, [servicesForBoost]);

  const requiresTargetChoice = targetTypes.length > 1;
  const reactionFlow = selectedPlatform === 'Facebook' && ['Likes', 'Reactions'].includes(selectedBoostType ?? '');
  const availableReactions = useMemo(() => {
    if (!reactionFlow) return [];
    const present = new Set(servicesForBoost.map(({ service }) => reactionFor(service)));
    return REACTION_OPTIONS.filter(({ value }) => present.has(value));
  }, [reactionFlow, servicesForBoost]);
  const requiresReactionChoice = reactionFlow && availableReactions.length > 0;

  const visiblePackages = useMemo(() => {
    if (requiresTargetChoice && !selectedTargetType) return [];
    if (requiresReactionChoice && !selectedReaction) return [];
    const matchingServices = servicesForBoost
      .filter(({ service }) => {
        if (reactionFlow && reactionFor(service) !== selectedReaction) return false;
        if (!requiresTargetChoice) return true;
        const targetType = targetTypeFor(service);
        return selectedTargetType === 'Not specified'
          ? targetType === null
          : targetType === selectedTargetType;
      })
      .map(({ service }) => service);
    return curatedPackages(matchingServices);
  }, [reactionFlow, requiresReactionChoice, requiresTargetChoice, selectedBoostType, selectedReaction, selectedTargetType, servicesForBoost]);

  const chooseProvider = (id: typeof provider) => {
    if (!id) return;
    setProvider(id);
    setSelectedPlatform(null);
    setSelectedBoostType(null);
    setSelectedTargetType(null);
    setSelectedReaction(null);
    setSelectedPackage(null);
    setOrderMode(null);
  };

  return (
    <div className="w-full pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#0a1725]">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white">
            Social Boosting
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose a platform, select a boost, then order. Your selections and price stay visible in the order summary.
          </p>
        </div>
        <Link
          href="/dashboard/boosting/orders"
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-orange-400 hover:text-slate-900 dark:border-slate-700 dark:text-slate-200 dark:hover:text-white"
        >
          My orders
        </Link>
      </div>

      {placed && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-200">
          <span>Order placed. Track its progress in “My orders”.</span>
          <button type="button" onClick={() => setPlaced(false)} className="text-xs">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={clearError} className="text-xs">
            Dismiss
          </button>
        </div>
      )}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0a1725]">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Provider</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {loadingProviders && <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />}
          {providers.map((row, index) => {
            const usable = row.configured && row.enabled;
            const active = row.id === provider;
            return (
              <button
                key={row.id}
                type="button"
                disabled={!usable}
                onClick={() => chooseProvider(row.id)}
                title={!row.configured ? 'Provider is not configured' : !row.enabled ? 'Provider is currently unavailable' : undefined}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${active ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white' : 'border-slate-200 text-slate-600 hover:border-orange-300 dark:border-slate-700 dark:text-slate-300'} ${!usable ? 'cursor-not-allowed opacity-40' : ''}`}
              >
                Provider {index + 1}
                {!usable && <span className="ml-2 text-[10px] uppercase tracking-wide text-slate-500">offline</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {activeProvider ? (
            <p className="text-[11px] text-slate-500">Prices include a {activeProvider.markupPercent}% service fee.</p>
          ) : <span />}
          {provider && (
            <button type="button" onClick={() => void refreshServices()} disabled={loadingServices} className="text-[11px] font-semibold text-orange-600 underline-offset-2 hover:underline disabled:opacity-50 dark:text-orange-300">
              {loadingServices ? 'Refreshing catalogue…' : 'Refresh catalogue'}
            </button>
          )}
        </div>
      </section>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(290px,0.8fr)]">
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0a1725]">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">1. Choose a social platform</span>
          <select
            value={selectedPlatform ?? ''}
            onChange={(event) => {
              const value = event.target.value;
              setSelectedPlatform(value || null);
              setSelectedBoostType(null);
              setSelectedTargetType(null);
              setSelectedReaction(null);
              setSelectedPackage(null);
              setOrderMode(null);
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-900 outline-none transition focus:border-orange-400 dark:border-slate-700 dark:bg-[#071321] dark:text-white"
          >
            <option value="" disabled>Select platform</option>
            {PLATFORM_OPTIONS.map(({ label }) => <option key={label} value={label}>{label}</option>)}
          </select>
        </label>

        {loadingServices && <p className="text-[11px] text-slate-500">Loading available boosts…</p>}
        {!loadingServices && services.length === 0 && !error && (
          <p className="text-[11px] text-slate-500">No boosting services are available right now.</p>
        )}

        {selectedPlatform && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">2. Choose a boost category</span>
            <select
              value={selectedBoostType ?? ''}
              onChange={(event) => {
                setSelectedBoostType(event.target.value || null);
                setSelectedTargetType(null);
                setSelectedReaction(null);
                setSelectedPackage(null);
                setOrderMode(null);
              }}
              disabled={loadingServices || boostTypes.length === 0}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-900 outline-none transition focus:border-orange-400 disabled:opacity-50 dark:border-slate-700 dark:bg-[#071321] dark:text-white"
            >
              <option value="" disabled>{loadingServices ? 'Loading boost types…' : 'Select what to boost'}</option>
              {boostTypes.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            {!loadingServices && boostTypes.length === 0 && (
              <span className="mt-1 block text-[11px] text-slate-500">No boost types are available for this platform.</span>
            )}
          </label>
        )}

        {selectedPlatform && selectedBoostType && requiresTargetChoice && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">3. Choose the target type</span>
            <select
              value={selectedTargetType ?? ''}
              onChange={(event) => {
                setSelectedTargetType(event.target.value || null);
                setSelectedReaction(null);
                setSelectedPackage(null);
                setOrderMode(null);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-900 outline-none transition focus:border-orange-400 dark:border-slate-700 dark:bg-[#071321] dark:text-white"
            >
              <option value="" disabled>Select target type</option>
              {targetTypes.map((targetType) => <option key={targetType} value={targetType}>{targetType}</option>)}
            </select>
          </label>
        )}

        {reactionFlow && availableReactions.length > 0 && (
          <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <legend className="px-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              {requiresTargetChoice ? '4.' : '3.'} Choose a Facebook reaction
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {availableReactions.map(({ value, emoji }) => {
                const selected = selectedReaction === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setSelectedReaction(value);
                      setSelectedPackage(null);
                      setOrderMode(null);
                    }}
                    className={`group flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-[1.03] hover:border-orange-400 hover:bg-orange-500/10 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${selected ? 'border-orange-500 bg-orange-500/10 text-slate-950 shadow-sm dark:text-white' : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'}`}
                  >
                    <span className="inline-block text-2xl transition-transform duration-200 group-hover:scale-125 group-hover:animate-bounce" aria-hidden="true">{emoji}</span>
                    <span>{value === 'Other reaction' ? 'Other' : value}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">Hover to preview the reaction; click one to filter matching services.</p>
          </fieldset>
        )}

        {selectedPlatform && selectedBoostType && (!requiresTargetChoice || selectedTargetType) && (!requiresReactionChoice || selectedReaction) && (
          <fieldset className="block">
            <legend className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">{(requiresTargetChoice ? 3 : 2) + (requiresReactionChoice ? 1 : 0) + 1}. Choose one of up to three packages</legend>
            {visiblePackages.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Boost package price tiers">
                {visiblePackages.map(({ service, label }) => {
                  const isSelected = selectedPackage?.service.id === service.id;
                  const tierText = label === 'Cheapest' ? 'Lowest eligible rate' : label === 'Mid-range' ? 'Closest eligible rate to the average' : 'Highest rate under the ₦5,000 cap';
                  return (
                    <button
                      key={service.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        setSelectedPackage({ service, label });
                        setOrderMode(null);
                      }}
                      className={`flex h-full flex-col rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${isSelected ? 'border-orange-500 bg-orange-500/10 shadow-sm ring-1 ring-orange-500/30' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-[#071321]'}`}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">{label}</span>
                        {isSelected && <span className="text-[10px] font-semibold text-orange-600 dark:text-orange-300">Selected</span>}
                      </span>
                      <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{tierText}</span>
                      <span className="mt-3 text-xl font-black text-slate-950 dark:text-white">₦{service.pricePer1000Ngn.toLocaleString()}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">per 1,000 · max ₦5,000</span>
                      <span className="mt-3 line-clamp-2 text-xs font-medium text-slate-700 dark:text-slate-200">{service.name}</span>
                      <span className="mt-auto pt-3 text-[10px] text-slate-500 dark:text-slate-400">Min {service.min.toLocaleString()} · {service.refill ? 'Refill available' : 'No refill'}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="block rounded-xl border border-dashed border-slate-300 px-3 py-4 text-[11px] text-slate-500 dark:border-slate-700">
                {loadingServices ? 'Loading available packages…' : 'No provider packages are available at or below ₦5,000 per 1,000 units for this boost.'}
              </span>
            )}
          </fieldset>
        )}

        {selectedPackage && (
          <div className="border-t border-slate-200 pt-3 text-[11px] text-slate-500 dark:border-slate-800">
            Selected package: {selectedPackage.label} · min {selectedPackage.service.min.toLocaleString()} · {selectedPackage.service.refill ? 'refill available' : 'no refill'}.
          </div>
        )}
      </section>

      <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0a1725] lg:sticky lg:top-6">
        <h2 className="text-base font-bold text-slate-950 dark:text-white">Order summary</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Your choices update here as you build the order.</p>
        <dl className="mt-5 space-y-4 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Platform</dt>
            <dd className="text-right font-medium text-slate-900 dark:text-white">{selectedPlatform ?? 'Not selected'}</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Boost</dt>
            <dd className="text-right font-medium text-slate-900 dark:text-white">{selectedBoostType ?? 'Not selected'}</dd>
          </div>
          {reactionFlow && (
            <div className="flex items-start justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Reaction</dt>
              <dd className="text-right font-medium text-slate-900 dark:text-white">
                {selectedReaction ? `${REACTION_OPTIONS.find((row) => row.value === selectedReaction)?.emoji ?? ''} ${selectedReaction}` : 'Choose an emoji'}
              </dd>
            </div>
          )}
          {selectedTargetType && selectedTargetType !== 'Not specified' && (
            <div className="flex items-start justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Target</dt>
              <dd className="text-right font-medium text-slate-900 dark:text-white">{selectedTargetType}</dd>
            </div>
          )}
          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Package</dt>
            <dd className="max-w-[65%] text-right font-medium text-slate-900 dark:text-white">{selectedPackage ? selectedPackage.label : 'Not selected'}</dd>
          </div>
        </dl>
        {selectedPackage ? (
          <div className="mt-5 rounded-xl bg-orange-500/10 p-4 dark:bg-orange-500/15">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Price per 1,000</p>
            <p className="mt-1 text-2xl font-black text-slate-950 dark:text-white">₦{selectedPackage.service.pricePer1000Ngn.toLocaleString()}</p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Minimum order: {selectedPackage.service.min.toLocaleString()} · starting cost ₦{selectedPackage.service.minPriceNgn.toLocaleString()}
            </p>
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Select a package to see its live pricing and minimum order here.
          </div>
        )}
        {activeProvider && <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">Provider fee: {activeProvider.markupPercent}%</p>}
        {selectedPackage && provider && (
          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            {orderMode === null && (
              <>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Choose how to order</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Review your target and quantity, then confirm the quoted wallet payment.</p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setOrderMode('single')}
                    className="rounded-xl bg-orange-500 px-4 py-3 text-left text-sm font-semibold text-white transition hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                  >
                    Single order
                    <span className="mt-1 block text-[11px] font-normal text-orange-50">One target link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderMode('mass')}
                    disabled={!supportsMassOrder(selectedPackage.service)}
                    className="rounded-xl border border-orange-500/50 bg-orange-500/10 px-4 py-3 text-left text-sm font-semibold text-slate-900 transition hover:bg-orange-500/20 disabled:cursor-not-allowed disabled:opacity-40 dark:text-white"
                  >
                    Mass order
                    <span className="mt-1 block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      {supportsMassOrder(selectedPackage.service) ? 'Multiple target links' : 'Not available for this service'}
                    </span>
                  </button>
                </div>
              </>
            )}
            {orderMode === 'single' && (
              <ServiceOrderModal
                inline
                provider={provider}
                service={selectedPackage.service}
                packageTitle={`${selectedPackage.label} ${selectedPlatform} ${reactionFlow && selectedReaction ? `${REACTION_OPTIONS.find((row) => row.value === selectedReaction)?.emoji} ${selectedReaction.toLowerCase()}` : selectedBoostType?.toLowerCase()}${selectedTargetType && selectedTargetType !== 'Not specified' ? ` · ${selectedTargetType}` : ''}`}
                onClose={() => setOrderMode(null)}
                onPlaced={() => setPlaced(true)}
              />
            )}
            {orderMode === 'mass' && (
              <MassOrderModal
                inline
                provider={provider}
                service={selectedPackage.service}
                packageTitle={`${selectedPackage.label} ${selectedPlatform} ${reactionFlow && selectedReaction ? `${REACTION_OPTIONS.find((row) => row.value === selectedReaction)?.emoji} ${selectedReaction.toLowerCase()}` : selectedBoostType?.toLowerCase()}${selectedTargetType && selectedTargetType !== 'Not specified' ? ` · ${selectedTargetType}` : ''}`}
                onClose={() => setOrderMode(null)}
                onPlaced={() => setPlaced(true)}
              />
            )}
          </div>
        )}
      </aside>
      </div>

    </div>
  );
}
