import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Heart, Link2, Ruler, ShoppingBag, X } from 'lucide-react';
import type { Category, Product, ProductColor, SiteTexts } from '../types/store.ts';
import { DEFAULT_PANTS_SIZE_ROWS, DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import { calcDiscountPercent, formatToman, toPersianDigits } from '../lib/persian.ts';
import ProductGallery from './ProductGallery.tsx';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  categories: Category[];
  storeName: string;
  siteTexts?: SiteTexts;
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onBack: () => void;
  onAddToCart: (product: Product, color: ProductColor, size: string, qty: number) => void;
}

export default function ProductDetailView({
  product,
  allProducts,
  categories,
  storeName,
  siteTexts,
  wishlistIds,
  onToggleWishlist,
  onSelectProduct,
  onBack,
  onAddToCart,
}: ProductDetailViewProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(siteTexts || {}) };
  const [selectedColor, setSelectedColor] = useState<ProductColor>(
    product.colors[0] || { nameFa: 'پیش‌فرض', hex: '#232328' },
  );
  const [selectedSize, setSelectedSize] = useState<string>(product.sizes[0] || '32');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    setSelectedColor(product.colors[0] || { nameFa: 'پیش‌فرض', hex: '#232328' });
    setSelectedSize(product.sizes[0] || '32');
    setQuantity(1);
    setCopiedLink(false);
  }, [product.id]);

  const handleCopyProductLink = async () => {
    const url = `${window.location.origin}/?product=${encodeURIComponent(product.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  // Dynamic SEO title, description & Schema.org Product JSON-LD
  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${product.nameFa} | ${storeName}`;
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') || '';
    if (metaDesc) metaDesc.setAttribute('content', product.descriptionFa);

    const scriptId = 'product-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.nameFa,
      description: product.descriptionFa,
      image: product.images,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'IRR',
        price: (product.discountPriceToman ?? product.priceToman) * 10,
        availability:
          product.stockQuantity > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    });

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc) metaDesc.setAttribute('content', prevDesc);
      scriptEl?.remove();
    };
  }, [product, storeName]);

  const relatedProducts = useMemo(() => {
    const others = allProducts.filter((p) => p.id !== product.id);
    // Prioritize complementary categories for styling / Shop the Look
    const diffCat = others.filter((p) => p.categorySlug !== product.categorySlug);
    const sameCat = others.filter((p) => p.categorySlug === product.categorySlug);
    return [...diffCat, ...sameCat].slice(0, 3);
  }, [allProducts, product.id, product.categorySlug]);

  const isPants = !['tshirts', 'shirts', 'hoodies'].includes(product.categorySlug);
  const categoryName =
    categories.find((c) => c.slug === product.categorySlug)?.nameFa || product.categorySlug;
  const effectivePrice = product.discountPriceToman ?? product.priceToman;
  const discountPct = calcDiscountPercent(product.priceToman, product.discountPriceToman);
  const isWished = wishlistIds.includes(product.id);

  const handleAdd = () => {
    onAddToCart(product, selectedColor, selectedSize, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-16">
      <div>
        {/* Breadcrumb Back */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#C8C2B6] hover:text-[#F3EFE6] cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 text-[#C9A96E]" />
            بازگشت به کاتالوگ محصولات
          </button>

          <div className="text-xs text-[#B8B2A6]">
            <span>{categoryName}</span>
            {product.isDemo && (
              <>
                <span className="mx-2" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#C9A96E]">محصول نمایشی (Demo)</span>
              </>
            )}
          </div>
        </div>

        {/* 2-Column Sticky PDP Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Product Image Gallery (7 cols) */}
          <div className="lg:col-span-7 lg:sticky lg:top-28">
            <ProductGallery product={product} selectedColor={selectedColor} />
          </div>

          {/* Contiguous Purchase Module (5 cols) */}
          <div className="lg:col-span-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#C9A96E] mb-2">
                <div className="flex items-center gap-2">
                  <span>{categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {product.stockQuantity > 0
                      ? `موجودی انبار: ${toPersianDigits(product.stockQuantity)} عدد`
                      : 'اتمام موجودی'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyProductLink()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#F3EFE6]/12 text-[11px] text-[#C8C2B6] hover:text-[#F3EFE6] hover:border-[#F3EFE6]/25 transition-colors cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        کپی شد
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5 text-[#C9A96E]" />
                        کپی لینک
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] transition-colors cursor-pointer ${
                      isWished
                        ? 'border-[#C9A96E] bg-[#C9A96E]/15 text-[#C9A96E]'
                        : 'border-[#F3EFE6]/12 text-[#C8C2B6] hover:text-[#F3EFE6]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-[#C9A96E]' : ''}`} />
                    {isWished ? 'در علاقه‌مندی‌ها' : 'ذخیره'}
                  </button>
                </div>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#F3EFE6] leading-snug text-balance mb-3">
                {product.nameFa}
              </h1>
              <p className="text-sm text-[#C8C2B6] leading-relaxed">{product.descriptionFa}</p>
            </div>

            {/* Pricing Block */}
            <div className="py-4 border-y border-[#F3EFE6]/10 flex items-baseline justify-between gap-4">
              <div>
                <div className="text-2xl font-bold text-[#F3EFE6] tabular-nums">
                  {formatToman(effectivePrice)}
                </div>
                {discountPct > 0 && (
                  <div className="flex items-center gap-2 mt-1 text-xs">
                    <span className="text-[#8E897E] line-through tabular-nums">
                      {formatToman(product.priceToman)}
                    </span>
                    <span className="text-[#C9A96E] font-semibold tabular-nums">
                      {toPersianDigits(discountPct)}٪ تخفیف ویژه
                    </span>
                  </div>
                )}
              </div>
              <span className="text-xs text-[#B8B2A6]">{texts.productPaymentBadge}</span>
            </div>

            {/* Color Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#B8B2A6]">رنگ انتخاب‌شده:</span>
                <span className="font-medium text-[#F3EFE6]">{selectedColor.nameFa}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {product.colors.map((c) => {
                  const active = c.nameFa === selectedColor.nameFa;
                  return (
                    <button
                      key={c.nameFa}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      title={c.nameFa}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[#C9A96E] bg-[#C9A96E]/10 text-[#F3EFE6]'
                          : 'border-[#F3EFE6]/12 bg-[#1E1E24] text-[#C8C2B6] hover:border-[#F3EFE6]/30'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-[#F3EFE6]/25 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="whitespace-nowrap">{c.nameFa}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selector + Interactive Size Guide */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[#B8B2A6]">سایز:</span>
                  <span className="font-numeric text-[#F3EFE6]">{selectedSize}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[#C9A96E] hover:text-[#D8BC88] underline-offset-4 hover:underline cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  {texts.productSizeGuideLabel}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[46px] px-3.5 py-2 rounded-lg text-xs font-numeric font-medium border transition-colors cursor-pointer ${
                      selectedSize === size
                        ? 'bg-[#C9A96E] border-[#C9A96E] text-[#111113] font-bold'
                        : 'bg-[#1E1E24] border-[#F3EFE6]/12 text-[#F3EFE6] hover:border-[#F3EFE6]/30'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity & Primary Buy CTA */}
            <div className="flex items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-lg bg-[#1E1E24] border border-[#F3EFE6]/12">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3.5 py-3 text-sm text-[#F3EFE6] hover:text-[#C9A96E] cursor-pointer"
                >
                  -
                </button>
                <span className="px-3 text-sm font-semibold tabular-nums text-[#F3EFE6]">
                  {toPersianDigits(quantity)}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stockQuantity), q + 1))}
                  className="px-3.5 py-3 text-sm text-[#F3EFE6] hover:text-[#C9A96E] cursor-pointer"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                disabled={product.stockQuantity <= 0}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] disabled:opacity-40 text-sm font-semibold text-[#111113] transition-colors whitespace-nowrap cursor-pointer"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    به سبد خرید اضافه شد
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    {product.stockQuantity > 0 ? texts.productAddToCartLabel : 'ناموجود'}
                  </>
                )}
              </button>
            </div>

            {product.specifications.length > 0 && (
              <div className="pt-4 border-t border-[#F3EFE6]/10">
                <h2 className="text-xs font-semibold text-[#C9A96E] mb-2">
                  {texts.productSpecsHeading}
                </h2>
                <dl className="divide-y divide-[#F3EFE6]/8 text-xs">
                  {product.specifications.map((spec, idx) => (
                    <div
                      key={`${spec.label}-${idx}`}
                      className="py-2 flex items-center justify-between gap-4"
                    >
                      <dt className="text-[#B8B2A6]">{spec.label}</dt>
                      <dd className="text-[#F3EFE6] font-medium text-left">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Styled With / Related Pieces */}
      {relatedProducts.length > 0 && (
        <section className="pt-10 border-t border-[#F3EFE6]/10 space-y-6">
          <div>
            <p className="text-xs text-[#C9A96E] mb-1">{texts.productRelatedEyebrow}</p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#F3EFE6]">
              {texts.productRelatedTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {relatedProducts.map((rel) => (
              <article
                key={rel.id}
                onClick={() => onSelectProduct(rel)}
                className="group rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 overflow-hidden cursor-pointer hover:border-[#C9A96E]/40 transition-colors"
              >
                <div className="aspect-[4/3] bg-[#121215] overflow-hidden">
                  {rel.images[0] ? (
                    <img
                      src={rel.images[0]}
                      alt={rel.nameFa}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : null}
                </div>
                <div className="p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#F3EFE6] group-hover:text-[#C9A96E] transition-colors line-clamp-1">
                    {rel.nameFa}
                  </h3>
                  <div className="text-xs font-bold text-[#C8C2B6] tabular-nums">
                    {formatToman(rel.discountPriceToman ?? rel.priceToman)}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          onClick={() => setSizeGuideOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-[#18181C] border border-[#F3EFE6]/15 p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#F3EFE6]/10 pb-3">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-[#C9A96E]" />
                <h3 className="text-base font-bold text-[#F3EFE6]">
                  جدول راهنمای سایز ({categoryName})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#24242C] text-[#C8C2B6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#B8B2A6] leading-relaxed">
              تمامی اندازه‌های زیر بر حسب سانتی‌متر و استاندارد سایزبندی شلوار مردانه هستند (خطای احتمالی ±۱ سانتی‌متر).
            </p>

            {isPants ? (
              <table className="w-full text-center text-xs border border-[#F3EFE6]/10 rounded-lg overflow-hidden">
                <thead className="bg-[#121215] text-[#C9A96E]">
                  <tr>
                    <th className="py-2.5 px-3">سایز کمر</th>
                    <th className="py-2.5 px-3">دور کمر (cm)</th>
                    <th className="py-2.5 px-3">دور باسن (cm)</th>
                    <th className="py-2.5 px-3">قد شلوار (cm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE6]/8 text-[#F3EFE6] tabular-nums">
                  {(texts.pantsSizeRows?.length ? texts.pantsSizeRows : DEFAULT_PANTS_SIZE_ROWS).map((row) => (
                    <tr key={row.size}>
                      <td className="py-2.5 font-numeric">{row.size}</td>
                      <td>{row.waist}</td>
                      <td>{row.hip}</td>
                      <td>{row.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-center text-xs border border-[#F3EFE6]/10 rounded-lg overflow-hidden">
                <thead className="bg-[#121215] text-[#C9A96E]">
                  <tr>
                    <th className="py-2.5 px-3">سایز</th>
                    <th className="py-2.5 px-3">عرض سینه</th>
                    <th className="py-2.5 px-3">عرض سرشانه</th>
                    <th className="py-2.5 px-3">قد لباس</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE6]/8 text-[#F3EFE6] tabular-nums">
                  <tr><td className="py-2.5 font-numeric">S</td><td>۵۴</td><td>۴۸</td><td>۶۹</td></tr>
                  <tr><td className="py-2.5 font-numeric">M</td><td>۵۷</td><td>۵۱</td><td>۷۱</td></tr>
                  <tr><td className="py-2.5 font-numeric">L</td><td>۶۰</td><td>۵۴</td><td>۷۴</td></tr>
                  <tr><td className="py-2.5 font-numeric">XL</td><td>۶۳</td><td>۵۷</td><td>۷۶</td></tr>
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
