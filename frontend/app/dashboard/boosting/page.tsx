'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import ServiceOrderModal from '@/components/boosting/ServiceOrderModal';
import { useBoostingCatalogue } from '@/hooks/useBoosting';
import type { BoostingService } from '@/types/boosting';

const PLATFORM_RULES: Array<{ label: string; pattern: RegExp }> = [
  { label: 'Instagram', pattern: /instagram|\binsta\b/i },
  { label: 'Facebook', pattern: /facebook|\bfb\b/i },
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
  'Twitch',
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
  { label: 'Likes', pattern: /likes?|hearts?/i },
  { label: 'Views', pattern: /views?|plays?|watch[\s-]*time|impressions?/i },
  { label: 'Comments', pattern: /comments?|replies|responses?/i },
  { label: 'Reviews', pattern: /reviews?|ratings?/i },
  { label: 'Shares', pattern: /shares?|reposts?|retweets?/i },
  { label: 'Saves', pattern: /saves?|bookmarks?/i },
  { label: 'Members', pattern: /members?|group\s*joins?/i },
  { label: 'Live viewers', pattern: /live\s*(?:stream\s*)?viewers?/i },
];

const BOOST_TYPE_ORDER = [
  ...BOOST_TYPE_RULES.map((row) => row.label),
  'Other',
];

function platformFor(service: BoostingService): string {
  const text = `${service.category} ${service.name} ${service.type}`;
  return PLATFORM_RULES.find((row) => row.pattern.test(text))?.label ?? 'Others';
}

function boostTypeFor(service: BoostingService): string {
  const text = `${service.name} ${service.type} ${service.category}`;
  return BOOST_TYPE_RULES.find((row) => row.pattern.test(text))?.label ?? 'Other';
}

export default function BoostingPage() {
  const {
    providers,
    provider,
    setProvider,
    activeProvider,
    services,
    search,
    setSearch,
    loadingProviders,
    loadingServices,
    error,
    clearError,
  } = useBoostingCatalogue();

  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
  const [selectedBoostType, setSelectedBoostType] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<BoostingService | null>(null);
  const [placed, setPlaced] = useState(false);

  const classifiedServices = useMemo(
    () =>
      services.map((service) => ({
        service,
        platform: platformFor(service),
        boostType: boostTypeFor(service),
      })).filter(({ service, platform }) => {
        const serviceText = `${service.category} ${service.name} ${service.type}`;
        return !HIDDEN_PLATFORM_LABELS.has(platform) && !HIDDEN_REVIEW_SERVICE_PATTERN.test(serviceText);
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

  const visibleServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    return classifiedServices
      .filter((row) => selectedPlatform === 'Everything' || row.platform === selectedPlatform)
      .filter((row) => row.boostType === selectedBoostType)
      .filter(({ service }) =>
        !query ||
        `${service.name} ${service.type} ${service.category}`
          .toLowerCase()
          .includes(query),
      )
      .map((row) => row.service);
  }, [classifiedServices, search, selectedBoostType, selectedPlatform]);

  const platformCount = (name: string) =>
    name === 'Everything'
      ? classifiedServices.length
      : classifiedServices.filter((row) => row.platform === name).length;

  const typeCount = (name: string) =>
    classifiedServices.filter(
      (row) =>
        (selectedPlatform === 'Everything' || row.platform === selectedPlatform) &&
        row.boostType === name,
    ).length;

  const chooseProvider = (id: typeof provider) => {
    if (!id) return;
    setProvider(id);
    setSelectedPlatform(null);
    setSelectedBoostType(null);
    setSearch('');
  };

  return (
    <div className="w-full pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#0a1725]">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white">
            Social Boosting
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose a platform, select what you want to boost, then place your order.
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
        {activeProvider && (
          <p className="mt-2 text-[11px] text-slate-500">
            Prices include a {activeProvider.markupPercent}% service fee.
          </p>
        )}
      </section>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0a1725]">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-xs font-bold text-white">1</span>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Choose a social platform</h2>
        </div>
        {loadingServices && (
          <p className="mb-3 text-xs text-slate-500">Checking the selected supplier for its latest services…</p>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PLATFORM_OPTIONS.map(({ label: name, symbol }) => (
              <button
                key={name}
                type="button"
                onClick={() => { setSelectedPlatform(name); setSelectedBoostType(null); }}
                className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${selectedPlatform === name ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white' : 'border-transparent bg-slate-50 text-slate-600 hover:border-orange-300 hover:bg-orange-50 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800'}`}
              >
                <span className="inline-flex h-5 min-w-5 items-center justify-center text-base font-bold text-slate-500 dark:text-slate-400">{symbol}</span>
                <span>{name}</span>
                <span
                  className="inline-flex h-5 min-w-6 items-center justify-center rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-900/60"
                  role={loadingServices ? 'status' : undefined}
                  aria-label={loadingServices ? 'Loading service count' : `${platformCount(name)} services`}
                >
                  {loadingServices ? (
                    <span className="h-2.5 w-2.5 animate-spin rounded-full border border-slate-400 border-t-transparent" />
                  ) : (
                    platformCount(name)
                  )}
                </span>
              </button>
            ))}
        </div>
        {!loadingServices && services.length === 0 && !error && (
          <p className="text-sm text-slate-500">No boosting services are available right now.</p>
        )}
      </section>

      {selectedPlatform && (
        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0a1725]">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-xs font-bold text-white">2</span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">What do you want to boost on {selectedPlatform}?</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {boostTypes.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedBoostType(name)}
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${selectedBoostType === name ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white' : 'border-slate-200 text-slate-600 hover:border-orange-300 dark:border-slate-700 dark:text-slate-300'}`}
              >
                <span>{name}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">{typeCount(name)}</span>
              </button>
            ))}
            {boostTypes.length === 0 && !loadingServices && <p className="text-sm text-slate-500">No boost types are available for this platform.</p>}
          </div>
        </section>
      )}

      {selectedPlatform && selectedBoostType && (
        <section className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">Step 3</p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Choose a {selectedBoostType.toLowerCase()} package</h2>
            </div>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search packages"
              className="w-full max-w-sm rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-orange-400 dark:border-slate-700 dark:bg-[#0a1725] dark:text-white"
            />
          </div>

          {loadingServices && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((key) => <div key={key} className="h-36 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />)}</div>}
          {!loadingServices && visibleServices.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center dark:border-slate-700">
              <p className="text-sm text-slate-500">No matching packages found.</p>
              <p className="mt-1 text-xs text-slate-500">Try another search or boost type.</p>
            </div>
          )}
          {!loadingServices && visibleServices.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleServices.map((service) => (
                <button
                  key={`${service.category}-${service.id}`}
                  type="button"
                  onClick={() => setSelectedService(service)}
                  className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-orange-400 hover:bg-orange-50/40 dark:border-slate-800 dark:bg-[#0a1725] dark:hover:bg-[#0d1d2f]"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">{service.category}</p>
                  <h3 className="mt-1.5 line-clamp-3 flex-1 text-sm font-medium leading-snug text-slate-900 dark:text-white">{service.name}</h3>
                  <div className="mt-3 flex flex-wrap gap-1">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">{service.type}</span>
                    {service.refill && <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">Refill</span>}
                    {service.cancel && <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-700 dark:text-sky-300">Cancel</span>}
                    {service.dripfeed && <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-700 dark:text-violet-300">Drip-feed</span>}
                  </div>
                  <div className="mt-3 flex items-end justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">₦{service.pricePer1000Ngn.toLocaleString()}<span className="text-[10px] font-normal text-slate-500"> / 1,000</span></p>
                      <p className="text-[10px] text-slate-500">from ₦{service.minPriceNgn.toLocaleString()} · min {service.min.toLocaleString()}</p>
                    </div>
                    <span className="text-xs font-medium text-orange-600 transition group-hover:text-orange-500 dark:text-orange-400">Choose quantity →</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {selectedService && provider && (
        <ServiceOrderModal
          provider={provider}
          service={selectedService}
          onClose={() => setSelectedService(null)}
          onPlaced={() => setPlaced(true)}
        />
      )}
    </div>
  );
}
