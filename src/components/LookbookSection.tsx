import { ArrowLeft } from 'lucide-react';
import type { Product, SiteTexts } from '../types/store.ts';
import { DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import { formatToman } from '../lib/persian.ts';

interface LookbookSectionProps {
  products: Product[];
  siteTexts?: SiteTexts;
  onSelectProduct: (product: Product) => void;
  onExploreCategory: (slug: string) => void;
}

export default function LookbookSection({
  products,
  siteTexts,
  onSelectProduct,
  onExploreCategory,
}: LookbookSectionProps) {
  const featured = products.filter((p) => p.images[0]).slice(0, 4);
  if (featured.length < 2) return null;

  const texts = { ...DEFAULT_SITE_TEXTS, ...(siteTexts || {}) };
  const mainLook = featured[0];
  const sideLooks = featured.slice(1, 4);

  return (
    <section className="border-b border-[#F3EFE6]/10 bg-[#121215]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-editorial text-sm tracking-[0.18em] text-[#C9A96E] mb-2">
              {texts.lookbookEyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F3EFE6] text-balance">
              {texts.lookbookTitle}
            </h2>
          </div>
          <button
            onClick={() => onExploreCategory('all')}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#C9A96E] hover:text-[#D8BC88] transition-colors whitespace-nowrap cursor-pointer"
          >
            {texts.lookbookCta}
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Primary Editorial Feature */}
          <article
            onClick={() => onSelectProduct(mainLook)}
            className="lg:col-span-6 group relative rounded-2xl overflow-hidden border border-[#F3EFE6]/12 bg-[#18181C] min-h-[400px] sm:min-h-[480px] cursor-pointer"
          >
            <img
              src={mainLook.images[0]}
              alt={mainLook.nameFa}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 ease-atelier group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D10]/95 via-[#0D0D10]/35 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-6 sm:p-8 flex items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs text-[#C9A96E]">{texts.lookbookHighlightLabel}</p>
                <h3 className="text-xl sm:text-2xl font-bold text-[#F3EFE6] text-balance">
                  {mainLook.nameFa}
                </h3>
                <p className="text-xs sm:text-sm text-[#C8C2B6] tabular-nums">
                  {formatToman(mainLook.discountPriceToman ?? mainLook.priceToman)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#C9A96E] group-hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold transition-colors whitespace-nowrap shrink-0">
                {texts.lookbookHighlightCta}
                <ArrowLeft className="w-3.5 h-3.5" />
              </span>
            </div>
          </article>

          {/* Secondary Editorial Cards */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4">
            {sideLooks.map((item, idx) => (
              <article
                key={item.id}
                onClick={() => onSelectProduct(item)}
                className="group rounded-2xl overflow-hidden border border-[#F3EFE6]/10 bg-[#18181C] flex flex-col lg:flex-row cursor-pointer hover:border-[#C9A96E]/40 transition-colors duration-200"
              >
                <div className="w-full lg:w-44 h-44 lg:h-auto shrink-0 bg-[#111113] overflow-hidden">
                  <img
                    src={item.images[0]}
                    alt={item.nameFa}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 ease-atelier group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-[#C9A96E] mb-1">
                      <span className="font-numeric">۰{idx + 2}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#B8B2A6]">{item.fabricInfo || 'برش اختصاصی بلک جین'}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold text-[#F3EFE6] group-hover:text-[#C9A96E] transition-colors line-clamp-1">
                      {item.nameFa}
                    </h3>
                    <p className="text-xs text-[#B8B2A6] line-clamp-2 mt-1 leading-relaxed">
                      {item.descriptionFa}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 border-t border-[#F3EFE6]/8 text-xs">
                    <span className="font-bold text-[#F3EFE6] tabular-nums">
                      {formatToman(item.discountPriceToman ?? item.priceToman)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#C9A96E] group-hover:text-[#D8BC88]">
                      مشاهده
                      <ArrowLeft className="w-3 h-3 transition-transform duration-200 group-hover:-translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
