import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, MapPin, Phone, Scissors, ShieldCheck, Truck } from 'lucide-react';
import type {
  CartItem,
  Category,
  Order,
  Product,
  ProductColor,
  StoreSettings,
} from './types/store.ts';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_DEMO_PRODUCTS,
  DEFAULT_SITE_TEXTS,
  DEFAULT_STORE_SETTINGS,
} from './data/defaultSeed.ts';
import { fetchStoreBundle } from './lib/api.ts';
import { resolveAssetUrl } from './lib/persian.ts';
import Header, { type AppView } from './components/Header.tsx';
import Footer from './components/Footer.tsx';
import LookbookSection from './components/LookbookSection.tsx';
import { AtelierStorySection, CategoryGalleryStrip } from './components/AtelierStorySection.tsx';
import ProductCatalog from './components/ProductCatalog.tsx';
import ProductDetailView from './components/ProductDetailView.tsx';
import CartDrawer from './components/CartDrawer.tsx';
import OrderTrackingView from './components/OrderTrackingView.tsx';
import StoreInfoView from './components/StoreInfoView.tsx';
import AdminDashboard from './components/AdminDashboard.tsx';

const DEFAULT_HERO_IMAGE = '/src/assets/images/hero_black_denim_1797467183601.jpg';

export default function App() {
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_DEMO_PRODUCTS);
  const [loading, setLoading] = useState(true);
  const [storeLoadError, setStoreLoadError] = useState<string | null>(null);
  const hasLoadedStore = useRef(false);

  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved =
        localStorage.getItem('blackjean_cart_v1') || localStorage.getItem('soha_cart_v1');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved =
        localStorage.getItem('blackjean_wishlist_v1') || localStorage.getItem('soha_wishlist_v1');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [recentOrders, setRecentOrders] = useState<Order[]>(() => {
    try {
      const saved =
        localStorage.getItem('blackjean_recent_orders_v1') ||
        localStorage.getItem('soha_recent_orders_v1');
      return saved ? (JSON.parse(saved) as Order[]) : [];
    } catch {
      return [];
    }
  });

  const refreshStore = useCallback(async () => {
    setStoreLoadError(null);
    try {
      const bundle = await fetchStoreBundle();
      const cleanedName =
        bundle.storeSettings.storeName && !bundle.storeSettings.storeName.includes('سُها')
          ? bundle.storeSettings.storeName
          : DEFAULT_STORE_SETTINGS.storeName;
      const cleanedTagline =
        bundle.storeSettings.storeTagline && !bundle.storeSettings.storeTagline.includes('سُها')
          ? bundle.storeSettings.storeTagline
          : DEFAULT_STORE_SETTINGS.storeTagline;
      const cleanedAbout =
        bundle.storeSettings.aboutText && !bundle.storeSettings.aboutText.includes('سُها')
          ? bundle.storeSettings.aboutText
          : DEFAULT_STORE_SETTINGS.aboutText;
      const cleanedBanners = (bundle.storeSettings.heroBanners || []).map((b) =>
        b.title.includes('سُها')
          ? {
              ...DEFAULT_STORE_SETTINGS.heroBanners[0],
              id: b.id,
              active: b.active,
              imageUrl: b.imageUrl || DEFAULT_HERO_IMAGE,
            }
          : b,
      );

      setStoreSettings({
        ...bundle.storeSettings,
        storeName: cleanedName,
        storeTagline: cleanedTagline,
        aboutText: cleanedAbout,
        heroBanners: cleanedBanners,
      });
      setCategories(bundle.categories);
      setProducts(bundle.products);
      setSelectedProduct((prev) =>
        prev ? bundle.products.find((p) => p.id === prev.id) || prev : null,
      );
      hasLoadedStore.current = true;
    } catch (error) {
      // Never present demo/seed content as if it were the live store.
      if (!hasLoadedStore.current) {
        setStoreLoadError(error instanceof Error ? error.message : 'ارتباط با پایگاه داده برقرار نشد.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStore();
  }, [refreshStore]);

  // Sync URL query params for deep links & SEO routes (?view=..., ?product=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view') as AppView | null;
    const pSlug = params.get('product');
    if (pSlug && products.length > 0) {
      const match = products.find((p) => p.slug === pSlug);
      if (match) {
        setSelectedProduct(match);
        setActiveView('product');
        return;
      }
    }
    if (v && ['home', 'catalog', 'track', 'about', 'admin'].includes(v)) {
      setActiveView(v);
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem('blackjean_cart_v1', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('blackjean_wishlist_v1', JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem('blackjean_recent_orders_v1', JSON.stringify(recentOrders));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentOrders]);

  const navigate = (view: AppView) => {
    setActiveView(view);
    if (view !== 'catalog') setWishlistOnly(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProductDetail = (product: Product) => {
    setSelectedProduct(product);
    setActiveView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  };

  const addToCart = (product: Product, color: ProductColor, size: string, qty: number) => {
    const key = `${product.id}__${color.nameFa}__${size}`;
    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key
            ? { ...item, quantity: Math.min(product.stockQuantity, item.quantity + qty) }
            : item,
        );
      }
      return [...prev, { key, product, color, size, quantity: qty }];
    });
  };

  const quickAddToCart = (product: Product) => {
    const defaultColor = product.colors[0] || { nameFa: 'مشکی زغالی', hex: '#161619' };
    const defaultSize = product.sizes[0] || '32';
    addToCart(product, defaultColor, defaultSize, 1);
    setCartOpen(true);
  };

  const updateCartQty = (key: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.key === key
          ? { ...item, quantity: Math.min(item.product.stockQuantity, qty) }
          : item,
      ),
    );
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const activeBanner =
    storeSettings.heroBanners.find((b) => b.active) || storeSettings.heroBanners[0];
  const siteTexts = { ...DEFAULT_SITE_TEXTS, ...(storeSettings.siteTexts || {}) };
  const heroImageUrl = resolveAssetUrl(activeBanner?.imageUrl || DEFAULT_HERO_IMAGE);

  // Avoid briefly rendering seed/demo content before the live store settings arrive.
  if (loading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#111113] text-[#F3EFE6]"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="h-10 w-10 rounded-full border-2 border-[#C9A96E]/25 border-t-[#C9A96E] animate-spin" />
        <p className="text-sm text-[#C8C2B6]">در حال آماده‌سازی فروشگاه بلک جین...</p>
      </div>
    );
  }

  if (storeLoadError) {
    return (
      <div dir="rtl" className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#111113] px-5 text-center text-[#F3EFE6]">
        <p className="text-base font-semibold">بارگذاری اطلاعات فروشگاه ناموفق بود</p>
        <p className="max-w-xl text-sm leading-7 text-[#C8C2B6]">{storeLoadError}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void refreshStore();
          }}
          className="rounded-lg bg-[#C9A96E] px-5 py-3 text-sm font-semibold text-[#111113]"
        >
          تلاش دوباره
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#111113] text-[#F3EFE6]">
      <Header
        storeSettings={storeSettings}
        activeView={activeView}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenWishlist={() => {
          setWishlistOnly(true);
          setActiveView('catalog');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <>
            {/* Editorial Menswear Denim & Trousers Hero */}
            {activeBanner && (
              <section className="relative border-b border-[#F3EFE6]/10 bg-[#121215] atelier-glow">
                <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                  <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
                    <div className="space-y-2.5">
                      <p className="font-editorial text-sm tracking-[0.22em] text-[#C9A96E]">
                        {siteTexts.heroEditionEyebrow || 'BLACK JEAN MENSWEAR'}
                      </p>
                      <p className="text-xs text-[#B8B2A6]">
                        {storeSettings.storeName} · {storeSettings.storeTagline}
                      </p>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-bold text-[#F3EFE6] leading-[1.2] text-balance">
                      {activeBanner.title}
                    </h1>

                    <p className="text-sm sm:text-base text-[#C8C2B6] leading-relaxed max-w-lg">
                      {activeBanner.subtitle}
                    </p>

                    <div className="flex flex-wrap items-center gap-3.5 pt-2">
                      <button
                        onClick={() => {
                          const el = document.getElementById('home-catalog');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                          else navigate('catalog');
                        }}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] font-semibold text-sm transition-colors duration-150 whitespace-nowrap cursor-pointer"
                      >
                        <span>
                          {activeBanner.ctaText === 'ورود به سالن سه‌بعدی'
                            ? 'مشاهده کلکسیون شلوارها'
                            : activeBanner.ctaText}
                        </span>
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          const label = (siteTexts.heroSecondaryCta || '').trim();
                          if (!label || label.includes('درباره')) {
                            navigate('about');
                          } else {
                            const el = document.getElementById('fit-lab');
                            if (el) el.scrollIntoView({ behavior: 'smooth' });
                            else navigate('about');
                          }
                        }}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#1A1A20] hover:bg-[#24242C] text-[#F3EFE6] border border-[#F3EFE6]/14 font-medium text-sm transition-colors duration-150 whitespace-nowrap cursor-pointer"
                      >
                        {siteTexts.heroSecondaryCta}
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <div className="relative w-full h-[320px] sm:h-[420px] lg:h-full min-h-[430px] rounded-2xl overflow-hidden border border-[#F3EFE6]/12 bg-[#18181C]">
                      <img
                        src={heroImageUrl}
                        alt={activeBanner.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D10]/85 via-[#0D0D10]/15 to-transparent" />
                      <div className="absolute bottom-5 right-5 left-5 flex items-end justify-between gap-4 text-xs">
                        <div>
                          <p className="text-[#C9A96E] font-editorial tracking-[0.18em]">
                            {siteTexts.heroEditionEyebrow || 'BLACK JEAN MENSWEAR'}
                          </p>
                          <p className="text-[#F3EFE6] font-medium mt-0.5">
                            {siteTexts.heroEditionLine}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('catalog')}
                          className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111113]/85 backdrop-blur-sm border border-[#F3EFE6]/15 text-[#F3EFE6] hover:border-[#C9A96E] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          همه شلوارها
                          <ArrowLeft className="w-3.5 h-3.5 text-[#C9A96E]" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Full-Width 4-Column Store Trust & Contact Strip */}
                <div className="border-t border-[#F3EFE6]/8 bg-[#141418]/90">
                  <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
                    <div className="flex items-start gap-3">
                      <Scissors className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-[#F3EFE6]">{siteTexts.feature1Title}</div>
                        <div className="text-[#B8B2A6] mt-0.5">{siteTexts.feature1Desc}</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Truck className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-[#F3EFE6]">{siteTexts.feature2Title}</div>
                        <div className="text-[#B8B2A6] mt-0.5">{siteTexts.feature2Desc}</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <ShieldCheck className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-[#F3EFE6]">{siteTexts.feature3Title}</div>
                        <div className="text-[#B8B2A6] mt-0.5">{siteTexts.feature3Desc}</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Phone className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-[#F3EFE6]">
                          {storeSettings.phone || 'مشاوره انتخاب سایز و فیت'}
                        </div>
                        <div className="text-[#B8B2A6] mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#C9A96E] shrink-0" />
                          <span>{storeSettings.city || 'ارسال به سراسر کشور'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Curated Men's Pants Silhouettes Showcase */}
            {!loading && (
              <CategoryGalleryStrip
                categories={categories}
                products={products}
                siteTexts={siteTexts}
                onSelectCategory={(slug) => {
                  setSelectedCategory(slug);
                  const el = document.getElementById('home-catalog');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                  else navigate('catalog');
                }}
              />
            )}

            {/* Editorial Lookbook Showcase */}
            {!loading && (
              <LookbookSection
                products={products}
                siteTexts={siteTexts}
                onSelectProduct={openProductDetail}
                onExploreCategory={(slug) => {
                  setSelectedCategory(slug);
                  const el = document.getElementById('home-catalog');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
              />
            )}

            {/* Featured Product Catalog Grid */}
            <div id="home-catalog">
              {loading ? (
                <div className="max-w-[1360px] mx-auto px-6 py-16 text-center text-sm text-[#B8B2A6]">
                  در حال بارگذاری کلکسیون بلک جین...
                </div>
              ) : (
                <ProductCatalog
                  products={products}
                  categories={categories}
                  selectedCategory={selectedCategory}
                  wishlistIds={wishlistIds}
                  wishlistOnly={wishlistOnly}
                  siteTexts={siteTexts}
                  onToggleWishlistOnly={setWishlistOnly}
                  onToggleWishlist={toggleWishlist}
                  onSelectCategory={setSelectedCategory}
                  onSelectProduct={openProductDetail}
                  onQuickAdd={quickAddToCart}
                />
              )}
            </div>

            {/* Interactive Fit Lab & Craftsmanship */}
            <div id="fit-lab">
              <AtelierStorySection
                categories={categories}
                siteTexts={siteTexts}
                onNavigate={navigate}
                onSelectCategory={(slug) => {
                  setSelectedCategory(slug);
                  const el = document.getElementById('home-catalog');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                  else navigate('catalog');
                }}
              />
            </div>
          </>
        )}

        {activeView === 'catalog' && (
          <ProductCatalog
            products={products}
            categories={categories}
            selectedCategory={selectedCategory}
            wishlistIds={wishlistIds}
            wishlistOnly={wishlistOnly}
            siteTexts={siteTexts}
            onToggleWishlistOnly={setWishlistOnly}
            onToggleWishlist={toggleWishlist}
            onSelectCategory={setSelectedCategory}
            onSelectProduct={openProductDetail}
            onQuickAdd={quickAddToCart}
          />
        )}

        {activeView === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            allProducts={products}
            categories={categories}
            storeName={storeSettings.storeName}
            siteTexts={siteTexts}
            wishlistIds={wishlistIds}
            onToggleWishlist={toggleWishlist}
            onSelectProduct={openProductDetail}
            onBack={() => navigate('catalog')}
            onAddToCart={addToCart}
          />
        )}

        {activeView === 'track' && (
          <OrderTrackingView
            recentOrders={recentOrders}
            siteTexts={siteTexts}
            onSyncOrders={setRecentOrders}
          />
        )}

        {activeView === 'about' && <StoreInfoView storeSettings={storeSettings} />}

        {activeView === 'admin' && (
          <AdminDashboard
            storeSettings={storeSettings}
            categories={categories}
            products={products}
            onRefreshStore={refreshStore}
          />
        )}
      </main>

      <Footer storeSettings={storeSettings} onNavigate={navigate} />

      <CartDrawer
        open={cartOpen}
        items={cart}
        storeSettings={storeSettings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemoveItem={(key) => setCart((prev) => prev.filter((i) => i.key !== key))}
        onClearCart={() => setCart([])}
        onOrderSuccess={(order) => {
          setRecentOrders((prev) => [order, ...prev]);
          void refreshStore();
        }}
      />
    </div>
  );
}
