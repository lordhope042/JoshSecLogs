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

const BOOST_TYPE_ORDER = ['Followers', 'Likes', 'Views', 'Subscribers', 'Comments', 'Shares'];

function platformFor(service: BoostingService): string {
  const text = `${service.category} ${service.name} ${service.type}`;
  return PLATFORM_RULES.find((row) => row.pattern.test(text))?.label ?? 'Others';
}

function boostTypeFor(service: BoostingService): string {
  const text = `${service.name} ${service.type} ${service.category}`;
  return BOOST_TYPE_RULES.find((row) => row.pattern.test(text))?.label ?? 'Other';
}

type PackageChoice = {
  service: BoostingService;
  label: 'Recommended' | 'Lowest price';
};

function recommendationScore(service: BoostingService): number {
  const text = `${service.name} ${service.type} ${service.category}`;
  const explicitlyPremium = /\b(?:premium|high[\s-]?quality|high[\s-]?grade|hq|real|organic)\b/i.test(text);
  return (service.refill ? 2 : 0) + (explicitlyPremium ? 3 : 0);
}

function curatedPackages(services: BoostingService[]): PackageChoice[] {
  if (services.length === 0) return [];

  const recommended = [...services].sort(
    (a, b) =>
      recommendationScore(b) - recommendationScore(a) ||
      a.pricePer1000Ngn - b.pricePer1000Ngn ||
      a.minPriceNgn - b.minPriceNgn,
  )[0];

  const lowestPrice = [...services].sort(
    (a, b) =>
      a.pricePer1000Ngn - b.pricePer1000Ngn ||
      a.minPriceNgn - b.minPriceNgn,
  )[0];

  const choices: PackageChoice[] = [{ service: recommended, label: 'Recommended' }];
  if (lowestPrice.id !== recommended.id) {
    choices.push({ service: lowestPrice, label: 'Lowest price' });
  }
  return choices;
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
  } = useBoostingCatalogue();

  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
  const [selectedBoostType, setSelectedBoostType] = useState<string | null>(null);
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

  const visiblePackages = useMemo(() => {
    const matchingServices = classifiedServices
      .filter((row) => selectedPlatform === 'Everything' || row.platform === selectedPlatform)
      .filter((row) => row.boostType === selectedBoostType)
      .map((row) => row.service);
    return curatedPackages(matchingServices);
  }, [classifiedServices, selectedBoostType, selectedPlatform]);

  const chooseProvider = (id: typeof provider) => {
    if (!id) return;
    setProvider(id);
    setSelectedPlatform(null);
    setSelectedBoostType(null);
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
            Pick a platform, choose a boost, then order.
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

      <section className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0a1725]">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">1. Choose a social platform</span>
          <select
            value={selectedPlatform ?? ''}
            onChange={(event) => {
              const value = event.target.value;
              setSelectedPlatform(value || null);
              setSelectedBoostType(null);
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
            <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">2. What do you want to boost?</span>
            <select
              value={selectedBoostType ?? ''}
              onChange={(event) => {
                setSelectedBoostType(event.target.value || null);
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

        {selectedPlatform && selectedBoostType && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">3. Choose a package</span>
            <select
              value={selectedPackage ? String(selectedPackage.service.id) : ''}
              onChange={(event) => {
                const serviceId = Number(event.target.value);
                const choice = visiblePackages.find((item) => item.service.id === serviceId) ?? null;
                setSelectedPackage(choice);
                setOrderMode(null);
              }}
              disabled={loadingServices || visiblePackages.length === 0}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-900 outline-none transition focus:border-orange-400 disabled:opacity-50 dark:border-slate-700 dark:bg-[#071321] dark:text-white"
            >
              <option value="" disabled>{loadingServices ? 'Loading packages…' : 'Select a package'}</option>
              {visiblePackages.map(({ service, label }) => (
                <option key={service.id} value={service.id}>
                  {label} · ₦{service.pricePer1000Ngn.toLocaleString()} per 1,000{service.refill ? ' · Refill available' : ''}
                </option>
              ))}
            </select>
            {!loadingServices && visiblePackages.length === 0 && (
              <span className="mt-1 block text-[11px] text-slate-500">No packages are available for this boost.</span>
            )}
          </label>
        )}

        {selectedPackage && (
          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>{selectedPackage.label} · min {selectedPackage.service.min.toLocaleString()} · {selectedPackage.service.refill ? 'Refill available' : 'No refill'}</span>
              {!supportsMassOrder(selectedPackage.service) && <span>Use Single Order for this package.</span>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOrderMode('single')}
                className="rounded-lg bg-orange-500 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Single Order
              </button>
              <button
                type="button"
                onClick={() => setOrderMode('mass')}
                disabled={!supportsMassOrder(selectedPackage.service)}
                className="rounded-lg border border-orange-500/50 bg-orange-500/10 px-3 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-orange-500/20 disabled:cursor-not-allowed disabled:opacity-40 dark:text-white"
              >
                Mass Order
              </button>
            </div>
          </div>
        )}
      </section>

      {selectedPackage && provider && orderMode === 'single' && (
        <ServiceOrderModal
          provider={provider}
          service={selectedPackage.service}
          packageTitle={`${selectedPackage.label} ${selectedPlatform} ${selectedBoostType?.toLowerCase()}`}
          onClose={() => setOrderMode(null)}
          onPlaced={() => setPlaced(true)}
        />
      )}

      {selectedPackage && provider && orderMode === 'mass' && (
        <MassOrderModal
          provider={provider}
          service={selectedPackage.service}
          packageTitle={`${selectedPackage.label} ${selectedPlatform} ${selectedBoostType?.toLowerCase()}`}
          onClose={() => setOrderMode(null)}
          onPlaced={() => setPlaced(true)}
        />
      )}
    </div>
  );
}
