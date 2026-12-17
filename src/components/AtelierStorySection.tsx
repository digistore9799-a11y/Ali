import { useState } from 'react';
import { ArrowLeft, Ruler } from 'lucide-react';
import type { Category, Product, SiteTexts } from '../types/store.ts';
import {
  DEFAULT_CRAFT_PILLARS,
  DEFAULT_FIT_PROFILES,
  DEFAULT_SILHOUETTE_CARDS,
  DEFAULT_SITE_TEXTS,
} from '../data/defaultSeed.ts';
import { resolveAssetUrl, toPersianDigits } from '../lib/persian.ts';
import type { AppView } from './Header.tsx';

interface CategoryGalleryStripProps {
  categories: Category[];
  products: Product[];
  siteTexts?: SiteTexts;
  onSelectCategory: (slug: string) => void;
}

export function CategoryGalleryStrip({
  categories,
  products,
  siteTexts,
  onSelectCategory,
}: CategoryGalleryStripProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(siteTexts || {}) };
  const cards = texts.silhouetteCards?.length ? texts.silhouetteCards : DEFAULT_SILHOUETTE_CARDS;

  const resolveTargetSlug = (preferred: string) => {
    if (categories.some((c) => c.slug === preferred)) return preferred;
    if ((preferred === 'baggy' || preferred === 'mom-fit') && categories.some((c) => c.slug === 'jeans')) {
      return 'jeans';
    }
    if (preferred === 'cargo' && categories.some((c) => c.slug === 'pants')) {
      return 'pants';
    }
    return 'all';
  };

  if (cards.length === 0) return null;

  return (
    <section className="border-b border-[#F3EFE6]/10 bg-[#111113]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-14 sm:py-18 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-editorial text-sm tracking-[0.2em] text-[#C9A96E] mb-1.5">
              {texts.silhouettesEyebrow || 'MENS DENIM & TROUSER SILHOUETTES'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F3EFE6] text-balance">
              {texts.silhouettesTitle || 'مرور بر اساس فرم و برش شلوار'}
            </h2>
          </div>
          <p className="text-xs text-[#B8B2A6] max-w-md leading-relaxed">
            {texts.silhouettesSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
          {cards.map((item) => {
            const targetSlug = resolveTargetSlug(item.targetSlug);
            const matchingCount =
              targetSlug === 'all'
                ? products.length
                : products.filter((p) => p.categorySlug === targetSlug).length;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectCategory(targetSlug)}
                className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-[#F3EFE6]/12 bg-[#18181C] text-right transition-transform duration-200 ease-atelier hover:-translate-y-1 hover:border-[#C9A96E]/50 cursor-pointer"
              >
                {item.image ? (
                  <img
                    src={resolveAssetUrl(item.image)}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-atelier group-hover:scale-[1.05]"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#1D1D23] to-[#121216]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E]/95 via-[#0B0B0E]/35 to-transparent" />
                <div className="absolute top-3.5 right-3.5 text-[10px] font-editorial tracking-[0.2em] text-[#C9A96E]">
                  {item.enSubtitle}
                </div>
                <div className="absolute bottom-0 inset-x-0 p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-[#F3EFE6] group-hover:text-[#C9A96E] transition-colors">
                      {item.title}
                    </h3>
                    <ArrowLeft className="w-3.5 h-3.5 text-[#C9A96E] transition-transform duration-200 group-hover:-translate-x-1 shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#C8C2B6] line-clamp-2 leading-relaxed">
                    {matchingCount > 0
                      ? `${item.specLine} · ${toPersianDigits(matchingCount)} مدل`
                      : item.specLine}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

interface AtelierStorySectionProps {
  categories: Category[];
  siteTexts?: SiteTexts;
  onNavigate: (view: AppView) => void;
  onSelectCategory: (slug: string) => void;
}

export function AtelierStorySection({
  categories,
  siteTexts,
  onNavigate,
  onSelectCategory,
}: AtelierStorySectionProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(siteTexts || {}) };
  const fits = texts.fitProfiles?.length ? texts.fitProfiles : DEFAULT_FIT_PROFILES;
  const pillars = texts.craftPillars?.length ? texts.craftPillars : DEFAULT_CRAFT_PILLARS;

  const [activeFitId, setActiveFitId] = useState<string>(fits[0]?.id || 'straight');
  const activeFit = fits.find((f) => f.id === activeFitId) || fits[0];

  const resolveFitCategory = (preferred: string) => {
    if (categories.some((c) => c.slug === preferred)) return preferred;
    if ((preferred === 'baggy' || preferred === 'mom-fit') && categories.some((c) => c.slug === 'jeans')) {
      return 'jeans';
    }
    if (preferred === 'cargo' && categories.some((c) => c.slug === 'pants')) {
      return 'pants';
    }
    return 'all';
  };

  return (
    <section className="border-t border-[#F3EFE6]/10 bg-[#131316]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-16">
        {/* Interactive Fit & Cut Explorer (Admin-Editable) */}
        {activeFit && (
          <div className="rounded-2xl border border-[#F3EFE6]/12 bg-[#16161A] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="font-editorial text-xs sm:text-sm tracking-[0.2em] text-[#C9A96E] mb-2">
                  {texts.fitLabEyebrow || 'BLACK JEAN FIT LAB'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#F3EFE6] text-balance">
                  {texts.fitLabTitle || 'فیتِ دقیق خودتان را انتخاب کنید'}
                </h2>
              </div>

              {/* Interactive Cut Switcher */}
              <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-[#111113] border border-[#F3EFE6]/10 w-fit">
                {fits.map((fit) => {
                  const active = fit.id === activeFit.id;
                  return (
                    <button
                      key={fit.id}
                      type="button"
                      onClick={() => setActiveFitId(fit.id)}
                      className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#C9A96E] text-[#111113] font-semibold'
                          : 'text-[#C8C2B6] hover:text-[#F3EFE6]'
                      }`}
                    >
                      {fit.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#C9A96E] font-numeric">
                  <span>{activeFit.code}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#B8B2A6] font-sans">{activeFit.weight}</span>
                </div>
                <p className="text-sm text-[#D6D0C4] leading-relaxed max-w-xl">
                  {activeFit.feel}
                </p>
                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[#F3EFE6]/10 text-xs">
                  <div>
                    <dt className="text-[#8E897E] mb-1">ارتفاع فاق جلو</dt>
                    <dd className="text-[#F3EFE6] font-medium">{activeFit.rise}</dd>
                  </div>
                  <div>
                    <dt className="text-[#8E897E] mb-1">عرض ران (سایز ۳۲)</dt>
                    <dd className="text-[#F3EFE6] font-medium">{activeFit.thigh}</dd>
                  </div>
                  <div>
                    <dt className="text-[#8E897E] mb-1">عرض دمپا</dt>
                    <dd className="text-[#F3EFE6] font-medium">{activeFit.hem}</dd>
                  </div>
                  <div>
                    <dt className="text-[#8E897E] mb-1">ست پیشنهادی</dt>
                    <dd className="text-[#F3EFE6] font-medium">{activeFit.pairing}</dd>
                  </div>
                </dl>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onSelectCategory(resolveFitCategory(activeFit.targetSlug))}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  مشاهده مدل‌های {activeFit.label}
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Architectural SVG Trouser Silhouette Blueprint */}
            <div className="lg:col-span-5 flex items-center justify-center">
              <div className="w-full max-w-[340px] aspect-square rounded-2xl border border-[#F3EFE6]/10 bg-[#111113] p-6 flex flex-col items-center justify-between">
                <div className="w-full flex items-center justify-between text-[11px] text-[#8E897E] font-numeric">
                  <span>SIZE 32 SPEC</span>
                  <span className="text-[#C9A96E]">{activeFit.code}</span>
                </div>

                <svg
                  viewBox="0 0 180 210"
                  className="w-44 h-48 text-[#C9A96E]"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="52"
                    y="20"
                    width="76"
                    height="11"
                    rx="2"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    fill="rgba(201,169,110,0.08)"
                  />
                  <path
                    d={`M52 31 L${52 - (activeFit.legTopWidth - 26)} 110 L${52 - (activeFit.legBottomWidth - 22)} 192 L84 192 L90 88 L96 192 L${128 + (activeFit.legBottomWidth - 22)} 192 L${128 + (activeFit.legTopWidth - 26)} 110 L128 31`}
                    stroke="#F3EFE6"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                    fill="rgba(243,239,230,0.04)"
                  />
                  <path d="M90 31 L90 74" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
                  <path d="M55 34 Q68 48 53 60" stroke="currentColor" strokeWidth="1.1" />
                  <path d="M125 34 Q112 48 127 60" stroke="currentColor" strokeWidth="1.1" />
                  <line
                    x1={52 - (activeFit.legBottomWidth - 22)}
                    y1="201"
                    x2="84"
                    y2="201"
                    stroke="currentColor"
                    strokeWidth="1"
                  />
                </svg>

                <div className="w-full flex items-center justify-between gap-2 text-[11px] text-[#B8B2A6] border-t border-[#F3EFE6]/10 pt-3">
                  <span className="truncate">{activeFit.hem}</span>
                  <span className="truncate">{activeFit.rise}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3 Craftsmanship Pillars (Admin-Editable) */}
        <div className="space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2">
              <p className="font-editorial text-sm tracking-[0.18em] text-[#C9A96E]">
                {texts.whyEyebrow || 'WHY BLACK JEAN'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F3EFE6] text-balance">
                {texts.whyTitle || 'شلواری که برای ماندگاری برش خورده است'}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="px-5 py-2.5 rounded-lg bg-[#1D1D22] hover:bg-[#26262D] border border-[#F3EFE6]/14 text-xs font-medium text-[#F3EFE6] transition-colors whitespace-nowrap cursor-pointer"
              >
                آشنایی با پوشاک بلک جین
              </button>
              <button
                type="button"
                onClick={() => onNavigate('track')}
                className="px-5 py-2.5 rounded-lg border border-[#C9A96E]/40 hover:border-[#C9A96E] text-xs font-medium text-[#C9A96E] hover:text-[#D8BC88] transition-colors whitespace-nowrap cursor-pointer"
              >
                پیگیری وضعیت سفارش
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#F3EFE6]/10 border-y border-[#F3EFE6]/10">
            {pillars.map((pillar, idx) => (
              <div
                key={`${pillar.index}-${idx}`}
                className="py-8 md:py-10 md:px-8 first:md:pr-0 last:md:pl-0 space-y-3"
              >
                <div className="font-editorial text-2xl font-semibold text-[#C9A96E]">
                  {pillar.index}
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-[#F3EFE6]">
                  {pillar.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#B8B2A6] leading-relaxed">
                  {pillar.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
