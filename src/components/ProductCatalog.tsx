import { useMemo, useState } from 'react';
import { Eye, Heart, ImageIcon, Search, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import type { Category, Product, SiteTexts } from '../types/store.ts';
import { DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import { calcDiscountPercent, formatToman, toPersianDigits } from '../lib/persian.ts';

interface ProductCatalogProps {
  products: Product[];
  categories: Category[];
  selectedCategory: string;
  wishlistIds: string[];
  wishlistOnly: boolean;
  siteTexts?: SiteTexts;
  onToggleWishlistOnly: (val: boolean) => void;
  onToggleWishlist: (productId: string) => void;
  onSelectCategory: (slug: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export default function ProductCatalog({
  products,
  categories,
  selectedCategory,
  wishlistIds,
  wishlistOnly,
  siteTexts,
  onToggleWishlistOnly,
  onToggleWishlist,
  onSelectCategory,
  onSelectProduct,
  onQuickAdd,
}: ProductCatalogProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(siteTexts || {}) };
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'priceAsc' | 'priceDesc' | 'discount'>('newest');
  const [sizeFilter, setSizeFilter] = useState<string>('all');
  const [priceFilter, setPriceFilter] = useState<'all' | 'under5' | '5to10' | 'over10'>('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [discountedOnly, setDiscountedOnly] = useState(false);

  const visibleCategories = useMemo(
    () =>
      categories.filter(
        (c) =>
          !['tshirts', 'shirts', 'hoodies'].includes(c.slug) ||
          products.some((p) => p.categorySlug === c.slug),
      ),
    [categories, products],
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.slug, c.nameFa);
    return map;
  }, [categories]);

  const allSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      for (const s of p.sizes) set.add(s);
    }
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;
      if (inStockOnly && p.stockQuantity <= 0) return false;
      if (discountedOnly && calcDiscountPercent(p.priceToman, p.discountPriceToman) <= 0) return false;
      if (sizeFilter !== 'all' && !p.sizes.includes(sizeFilter)) return false;

      const effective = p.discountPriceToman ?? p.priceToman;
      if (priceFilter === 'under5' && effective >= 5_000_000) return false;
      if (priceFilter === '5to10' && (effective < 5_000_000 || effective > 10_000_000)) return false;
      if (priceFilter === 'over10' && effective <= 10_000_000) return false;

      if (!q) return true;
      return (
        p.nameFa.toLowerCase().includes(q) ||
        p.descriptionFa.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'priceAsc') {
      sorted.sort(
        (a, b) => (a.discountPriceToman ?? a.priceToman) - (b.discountPriceToman ?? b.priceToman),
      );
    } else if (sortBy === 'priceDesc') {
      sorted.sort(
        (a, b) => (b.discountPriceToman ?? b.priceToman) - (a.discountPriceToman ?? a.priceToman),
      );
    } else if (sortBy === 'discount') {
      sorted.sort(
        (a, b) =>
          calcDiscountPercent(b.priceToman, b.discountPriceToman) -
          calcDiscountPercent(a.priceToman, a.discountPriceToman),
      );
    }
    return sorted;
  }, [
    products,
    selectedCategory,
    searchQuery,
    sortBy,
    sizeFilter,
    priceFilter,
    inStockOnly,
    discountedOnly,
    wishlistOnly,
    wishlistIds,
  ]);

  const clearFilters = () => {
    setSearchQuery('');
    setSizeFilter('all');
    setPriceFilter('all');
    setInStockOnly(false);
    setDiscountedOnly(false);
    onToggleWishlistOnly(false);
    onSelectCategory('all');
  };

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-14 sm:py-18">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-7">
        <div>
          <p className="font-editorial text-sm tracking-[0.18em] text-[#C9A96E] mb-2">
            {texts.catalogEyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#F3EFE6] text-balance">
            {texts.catalogTitle}
          </h2>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#B8B2A6] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی مدل شلوار، جین، بگ یا پارچه..."
              className="w-full pr-9 pl-3 py-2.5 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] placeholder:text-[#8E897E] focus:outline-none focus:border-[#C9A96E]"
            />
          </div>

          <div className="inline-flex items-center gap-2 bg-[#18181C] border border-[#F3EFE6]/12 rounded-lg px-3 py-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#C9A96E]" />
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'priceAsc' | 'priceDesc' | 'discount')
              }
              aria-label="مرتب‌سازی"
              className="bg-transparent text-xs text-[#F3EFE6] focus:outline-none cursor-pointer"
            >
              <option value="newest" className="bg-[#18181C]">
                جدیدترین
              </option>
              <option value="priceAsc" className="bg-[#18181C]">
                ارزان‌ترین
              </option>
              <option value="priceDesc" className="bg-[#18181C]">
                گران‌ترین
              </option>
              <option value="discount" className="bg-[#18181C]">
                بیشترین تخفیف
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 overflow-x-auto mb-4">
        <button
          onClick={() => onSelectCategory('all')}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-[#C9A96E] text-[#111113] font-semibold'
              : 'text-[#C8C2B6] hover:text-[#F3EFE6]'
          }`}
        >
          همه شلوارها
        </button>
        {visibleCategories.map((cat) => (
          <button
            key={cat.slug}
            onClick={() => onSelectCategory(cat.slug)}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === cat.slug
                ? 'bg-[#C9A96E] text-[#111113] font-semibold'
                : 'text-[#C8C2B6] hover:text-[#F3EFE6]'
            }`}
          >
            {cat.nameFa}
          </button>
        ))}
      </div>

      {/* Advanced Filters Row (Size, Price, Stock, Discount, Wishlist) */}
      <div className="flex flex-wrap items-center gap-3 mb-10 text-xs">
        <select
          value={sizeFilter}
          onChange={(e) => setSizeFilter(e.target.value)}
          aria-label="فیلتر سایز"
          className="px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] cursor-pointer focus:outline-none focus:border-[#C9A96E]"
        >
          <option value="all">همه سایزها</option>
          {allSizes.map((s) => (
            <option key={s} value={s}>
              سایز {s}
            </option>
          ))}
        </select>

        <select
          value={priceFilter}
          onChange={(e) => setPriceFilter(e.target.value as 'all' | 'under5' | '5to10' | 'over10')}
          aria-label="محدوده قیمت"
          className="px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] cursor-pointer focus:outline-none focus:border-[#C9A96E]"
        >
          <option value="all">همه قیمت‌ها</option>
          <option value="under5">تا ۵ میلیون تومان</option>
          <option value="5to10">۵ تا ۱۰ میلیون تومان</option>
          <option value="over10">بالای ۱۰ میلیون تومان</option>
        </select>

        <button
          type="button"
          onClick={() => setInStockOnly((v) => !v)}
          className={`px-3.5 py-2 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
            inStockOnly
              ? 'border-[#C9A96E] bg-[#C9A96E]/15 text-[#C9A96E]'
              : 'border-[#F3EFE6]/12 bg-[#18181C] text-[#C8C2B6] hover:text-[#F3EFE6]'
          }`}
        >
          فقط موجود
        </button>

        <button
          type="button"
          onClick={() => setDiscountedOnly((v) => !v)}
          className={`px-3.5 py-2 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
            discountedOnly
              ? 'border-[#C9A96E] bg-[#C9A96E]/15 text-[#C9A96E]'
              : 'border-[#F3EFE6]/12 bg-[#18181C] text-[#C8C2B6] hover:text-[#F3EFE6]'
          }`}
        >
          تخفیف‌دار
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlistOnly(!wishlistOnly)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
            wishlistOnly
              ? 'border-[#C9A96E] bg-[#C9A96E]/15 text-[#C9A96E]'
              : 'border-[#F3EFE6]/12 bg-[#18181C] text-[#C8C2B6] hover:text-[#F3EFE6]'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${wishlistOnly ? 'fill-[#C9A96E]' : ''}`} />
          علاقه‌مندی‌ها ({toPersianDigits(wishlistIds.length)})
        </button>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#F3EFE6]/10 bg-[#18181C] py-16 px-6 text-center space-y-3">
          <p className="font-editorial text-xs tracking-[0.18em] text-[#C9A96E]">
            BLACK JEAN COLLECTION
          </p>
          <p className="text-base font-semibold text-[#F3EFE6]">
            {products.length === 0
              ? 'کلکسیون جدید شلوار و جین به‌زودی در ویترین قرار می‌گیرد'
              : 'مدلی مطابق فیلترهای شما یافت نشد'}
          </p>
          <p className="text-xs text-[#B8B2A6] max-w-md mx-auto leading-relaxed">
            {products.length === 0
              ? 'می‌توانید از پنل مدیریت، محصولات کلکسیون را با تصاویر و موجودی واقعی منتشر کنید.'
              : 'عبارت جستجو یا فیلترهای انتخاب‌شده را تغییر دهید.'}
          </p>
          {products.length > 0 && (
            <div className="pt-2">
              <button
                onClick={clearFilters}
                className="px-5 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold transition-colors cursor-pointer"
              >
                نمایش همه محصولات
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {filteredProducts.map((product) => {
            const discountPct = calcDiscountPercent(product.priceToman, product.discountPriceToman);
            const effectivePrice = product.discountPriceToman ?? product.priceToman;
            const catName = categoryMap.get(product.categorySlug) || product.categorySlug;
            const isWished = wishlistIds.includes(product.id);
            const secondaryImg =
              product.images[1] ||
              product.colors.find((c) => c.imageUrl && c.imageUrl !== product.images[0])?.imageUrl;

            return (
              <article
                key={product.id}
                className="group rounded-2xl bg-[#18181C] border border-[#F3EFE6]/10 overflow-hidden flex flex-col transition-transform duration-200 ease-atelier hover:-translate-y-0.5 hover:border-[#C9A96E]/35"
              >
                {/* Product Media with Secondary Image Hover Swap & Wishlist Heart */}
                <div className="relative aspect-[4/3] w-full bg-[#121215] overflow-hidden">
                  <div onClick={() => onSelectProduct(product)} className="w-full h-full cursor-pointer">
                    {product.images[0] ? (
                      <>
                        <img
                          src={product.images[0]}
                          alt={product.nameFa}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 ease-atelier group-hover:scale-[1.03]"
                        />
                        {secondaryImg && (
                          <img
                            src={secondaryImg}
                            alt=""
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                          />
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1B1B20] to-[#121215] text-[#C9A96E] p-6 text-center">
                        <ImageIcon className="w-9 h-9 mb-2 opacity-80" />
                        <span className="text-xs text-[#C8C2B6]">{product.nameFa}</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWishlist(product.id);
                    }}
                    aria-label="افزودن به علاقه‌مندی‌ها"
                    className="absolute top-3 left-3 p-2.5 rounded-lg bg-[#141418]/85 backdrop-blur-sm border border-[#F3EFE6]/15 text-[#F3EFE6] hover:border-[#C9A96E] transition-colors cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 ${isWished ? 'fill-[#C9A96E] text-[#C9A96E]' : 'text-[#F3EFE6]'}`}
                    />
                  </button>

                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#18181C]/80 to-transparent pointer-events-none" />
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-[#B8B2A6] mb-2">
                      <span>{catName}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {product.stockQuantity > 0
                          ? `موجود (${toPersianDigits(product.stockQuantity)})`
                          : 'ناموجود'}
                      </span>
                      {discountPct > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C9A96E]">{toPersianDigits(discountPct)}٪ تخفیف</span>
                        </>
                      )}
                      {product.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#8E897E]">نمایشی</span>
                        </>
                      )}
                    </div>

                    <h3
                      onClick={() => onSelectProduct(product)}
                      className="text-base font-semibold text-[#F3EFE6] hover:text-[#C9A96E] transition-colors cursor-pointer line-clamp-1 mb-1.5"
                    >
                      {product.nameFa}
                    </h3>

                    <p className="text-xs text-[#B8B2A6] line-clamp-2 leading-relaxed">
                      {product.descriptionFa}
                    </p>
                  </div>

                  {/* Color Swatches + Price Baseline */}
                  <div className="space-y-4 pt-3 border-t border-[#F3EFE6]/8">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5">
                        {product.colors.slice(0, 4).map((c) => (
                          <span
                            key={c.nameFa}
                            title={c.nameFa}
                            className="w-3.5 h-3.5 rounded-full border border-[#F3EFE6]/25"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>

                      <div className="text-left">
                        <div className="text-sm font-bold text-[#F3EFE6] tabular-nums">
                          {formatToman(effectivePrice)}
                        </div>
                        {discountPct > 0 && (
                          <div className="text-[11px] text-[#8E897E] line-through tabular-nums">
                            {formatToman(product.priceToman)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        onClick={() => onSelectProduct(product)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#222228] hover:bg-[#2B2B33] text-xs font-medium text-[#F3EFE6] border border-[#F3EFE6]/10 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#C9A96E]" />
                        مشاهده جزئیات
                      </button>
                      <button
                        onClick={() => onQuickAdd(product)}
                        disabled={product.stockQuantity <= 0}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] disabled:opacity-40 text-xs font-semibold text-[#111113] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        خرید سریع
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
