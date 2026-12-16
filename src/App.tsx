import { useCallback, useEffect, useState } from 'react';
import { MapPin, Phone, Scissors, ShieldCheck, Sparkles, Truck } from 'lucide-react';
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
import Header, { type AppView } from './components/Header.tsx';
import Footer from './components/Footer.tsx';
import LookbookSection from './components/LookbookSection.tsx';
import ProductCatalog from './components/ProductCatalog.tsx';
import ProductDetailView from './components/ProductDetailView.tsx';
import CartDrawer from './components/CartDrawer.tsx';
import OrderTrackingView from './components/OrderTrackingView.tsx';
import StoreInfoView from './components/StoreInfoView.tsx';
import AdminDashboard from './components/AdminDashboard.tsx';

export default function App() {
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_DEMO_PRODUCTS);
  const [loading, setLoading] = useState(true);

  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('soha_cart_v1');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('soha_wishlist_v1');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [recentOrders, setRecentOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem('soha_recent_orders_v1');
      return saved ? (JSON.parse(saved) as Order[]) : [];
    } catch {
      return [];
    }
  });

  const refreshStore = useCallback(async () => {
    try {
      const bundle = await fetchStoreBundle();
      setStoreSettings(bundle.storeSettings);
      setCategories(bundle.categories);
      setProducts(bundle.products);
      setSelectedProduct((prev) =>
        prev ? bundle.products.find((p) => p.id === prev.id) || prev : null,
      );
    } catch {
      // Keep default demo seed if network temporarily fails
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
      localStorage.setItem('soha_cart_v1', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('soha_wishlist_v1', JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem('soha_recent_orders_v1', JSON.stringify(recentOrders));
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
    const defaultColor = product.colors[0] || { nameFa: 'پیش‌فرض', hex: '#232328' };
    const defaultSize = product.sizes[0] || 'M';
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
            {/* Editorial Luxury Hero */}
            {activeBanner && (
              <section className="border-b border-[#F3EFE6]/10 bg-[#131316]">
                <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                  <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
                    <p className="text-xs text-[#C9A96E]">
                      {storeSettings.storeName} · {storeSettings.storeTagline}
                    </p>
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F3EFE6] leading-tight text-balance">
                      {activeBanner.title}
                    </h1>
                    <p className="text-sm sm:text-base text-[#C8C2B6] leading-relaxed max-w-lg">
                      {activeBanner.subtitle}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        onClick={() => {
                          const el = document.getElementById('home-catalog');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                          else navigate('catalog');
                        }}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        {activeBanner.ctaText === 'ورود به سالن سه‌بعدی'
                          ? 'مشاهده کلکسیون'
                          : activeBanner.ctaText}
                      </button>
                      <button
                        onClick={() => navigate('about')}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#1C1C22] hover:bg-[#25252C] text-[#F3EFE6] border border-[#F3EFE6]/14 font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {siteTexts.heroSecondaryCta}
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <div className="w-full h-[300px] sm:h-[400px] lg:h-full min-h-[380px] rounded-xl overflow-hidden border border-[#F3EFE6]/10 bg-[#18181C]">
                      {activeBanner.imageUrl ? (
                        <img
                          src={activeBanner.imageUrl}
                          alt={activeBanner.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Full-Width 4-Column Store Trust & Contact Strip */}
                <div className="border-t border-[#F3EFE6]/8 bg-[#151519]">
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
                        <div className="font-semibold text-[#F3EFE6]">{storeSettings.phone}</div>
                        <div className="text-[#B8B2A6] mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#C9A96E]" />
                          {storeSettings.city}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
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
                  در حال بارگذاری کلکسیون...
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
