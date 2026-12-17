import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Eye,
  FolderKanban,
  Layers,
  Lock,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Ruler,
  Save,
  Scissors,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  Category,
  Coupon,
  CraftPillarConfig,
  CustomerSummary,
  EnamadConfig,
  FitProfileConfig,
  Order,
  OrderStatus,
  PantsSizeRow,
  Product,
  ProductColor,
  ProductSpec,
  SilhouetteCardConfig,
  SiteTexts,
  StoreSettings,
} from '../types/store.ts';
import {
  DEFAULT_CRAFT_PILLARS,
  DEFAULT_ENAMAD_CONFIG,
  DEFAULT_FIT_PROFILES,
  DEFAULT_PANTS_SIZE_ROWS,
  DEFAULT_SILHOUETTE_CARDS,
  DEFAULT_SITE_TEXTS,
} from '../data/defaultSeed.ts';
import {
  ORDER_STATUS_LABELS,
  formatPersianDate,
  formatToman,
  sanitizeUrl,
  toPersianDigits,
} from '../lib/persian.ts';
import {
  claimFirstAdmin,
  clearAdminSession,
  createAdminCoupon,
  deleteAdminCoupon,
  deleteCategory,
  deleteProduct,
  fetchAdminCoupons,
  fetchAdminCustomers,
  fetchAdminOrders,
  getAdminAuthStatus,
  loginAdmin,
  saveCategory,
  saveProduct,
  toggleAdminCoupon,
  updateOrderStatus,
  updateStoreSettings,
  uploadAssetFile,
} from '../lib/api.ts';

interface AdminDashboardProps {
  storeSettings: StoreSettings;
  categories: Category[];
  products: Product[];
  onRefreshStore: () => Promise<void>;
}

type AdminTab = 'products' | 'orders' | 'customers' | 'coupons' | 'categories' | 'settings';

export default function AdminDashboard({
  storeSettings,
  categories,
  products,
  onRefreshStore,
}: AdminDashboardProps) {
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'supabase' | 'express'>('express');
  const [claimed, setClaimed] = useState(true);
  const [envPasscodeSet, setEnvPasscodeSet] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [toast, setToast] = useState<string | null>(null);

  // Orders, Customers & Coupons
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [adminDataError, setAdminDataError] = useState<string | null>(null);
  const [statusDrafts, setStatusDrafts] = useState<Record<string, OrderStatus>>({});
  const [postalDrafts, setPostalDrafts] = useState<Record<string, string>>({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [enlargedReceiptUrl, setEnlargedReceiptUrl] = useState<string | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');

  // Coupon Form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPercent, setNewCouponPercent] = useState(10);
  const [newCouponMinOrder, setNewCouponMinOrder] = useState(2000000);

  // Product Editor & Filter State
  const [productSearch, setProductSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [sizesInput, setSizesInput] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#C9A96E');
  const [newColorImageUrl, setNewColorImageUrl] = useState('');
  const [newSpecLabel, setNewSpecLabel] = useState('');
  const [newSpecValue, setNewSpecValue] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Categories & Banners State
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const buildSafeSiteTexts = (st?: SiteTexts): SiteTexts => ({
    ...DEFAULT_SITE_TEXTS,
    ...(st || {}),
    silhouetteCards:
      st?.silhouetteCards && st.silhouetteCards.length > 0
        ? st.silhouetteCards.map((c) => ({ ...c }))
        : DEFAULT_SILHOUETTE_CARDS.map((c) => ({ ...c })),
    fitProfiles:
      st?.fitProfiles && st.fitProfiles.length > 0
        ? st.fitProfiles.map((f) => ({ ...f }))
        : DEFAULT_FIT_PROFILES.map((f) => ({ ...f })),
    craftPillars:
      st?.craftPillars && st.craftPillars.length > 0
        ? st.craftPillars.map((p) => ({ ...p }))
        : DEFAULT_CRAFT_PILLARS.map((p) => ({ ...p })),
    pantsSizeRows:
      st?.pantsSizeRows && st.pantsSizeRows.length > 0
        ? st.pantsSizeRows.map((r) => ({ ...r }))
        : DEFAULT_PANTS_SIZE_ROWS.map((r) => ({ ...r })),
    enamad: {
      ...DEFAULT_ENAMAD_CONFIG,
      ...(st?.enamad || {}),
    },
  });

  const updateEnamad = (patch: Partial<EnamadConfig>) => {
    setSettingsForm((prev) => {
      const safe = buildSafeSiteTexts(prev.siteTexts);
      return {
        ...prev,
        siteTexts: {
          ...safe,
          enamad: {
            ...DEFAULT_ENAMAD_CONFIG,
            ...(safe.enamad || {}),
            ...patch,
          },
        },
      };
    });
  };

  const applyEnamadSnippet = (snippet: string) => {
    const trimmed = snippet.trim();
    if (!trimmed) return;
    const hrefMatch = trimmed.match(/href\s*=\s*['"]([^'"]+)['"]/i);
    const srcMatch = trimmed.match(/src\s*=\s*['"]([^'"]+)['"]/i);
    const idMatch = trimmed.match(/[?&]id=([A-Za-z0-9_-]+)/i);
    const codeMatch = trimmed.match(/[?&]Code=([A-Za-z0-9_-]+)/i);

    const enamadId = idMatch?.[1] || '';
    const enamadCode = codeMatch?.[1] || '';
    const verifyUrl =
      hrefMatch?.[1] ||
      (enamadId && enamadCode ? `https://trustseal.enamad.ir/?id=${enamadId}&Code=${enamadCode}` : '');
    const imageUrl =
      srcMatch?.[1] ||
      (enamadId && enamadCode
        ? `https://trustseal.enamad.ir/logo.aspx?id=${enamadId}&Code=${enamadCode}`
        : '');

    if (!verifyUrl && !imageUrl && !enamadId) {
      showToast('کد اینماد معتبر در متن یافت نشد؛ لینک یا شناسه و Code را وارد کنید.');
      return;
    }

    updateEnamad({
      enabled: true,
      ...(enamadId ? { enamadId } : {}),
      ...(enamadCode ? { enamadCode } : {}),
      ...(verifyUrl ? { verifyUrl } : {}),
      ...(imageUrl ? { imageUrl } : {}),
    });
    showToast('مشخصات اینماد استخراج و در فرم ثبت شد؛ دکمه ذخیره را بزنید.');
  };

  // Store Settings Form State
  const [settingsForm, setSettingsForm] = useState<StoreSettings>({
    ...storeSettings,
    siteTexts: buildSafeSiteTexts(storeSettings.siteTexts),
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsForm({
      ...storeSettings,
      siteTexts: buildSafeSiteTexts(storeSettings.siteTexts),
    });
  }, [storeSettings]);

  const updateSiteText = <K extends keyof SiteTexts>(key: K, value: SiteTexts[K]) => {
    setSettingsForm((prev) => ({
      ...prev,
      siteTexts: {
        ...buildSafeSiteTexts(prev.siteTexts),
        [key]: value,
      },
    }));
  };

  const persistHomepageLayout = async (msg = 'تغییرات صفحه نخست و جدول سایز ذخیره شد.') => {
    setSavingSettings(true);
    try {
      await updateStoreSettings(settingsForm);
      await onRefreshStore();
      showToast(msg);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات');
    } finally {
      setSavingSettings(false);
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAuthState = async () => {
    setAuthLoading(true);
    try {
      const st = await getAdminAuthStatus();
      setAuthMode(st.mode);
      setClaimed(st.claimed);
      setEnvPasscodeSet(st.envPasscodeSet);
      setAdminEmail(st.loggedInEmail);
      if (st.loggedInEmail) {
        await loadAdminData();
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const loadAdminData = async () => {
    setRefreshingOrders(true);
    setAdminDataError(null);
    try {
      // Fetch orders once; customer summaries are derived from this same result.
      const ords = await fetchAdminOrders();
      const custs = await fetchAdminCustomers(ords);
      setOrders(ords);
      setCustomers(custs);
      setStatusDrafts({});
      setPostalDrafts({});
      try {
        setCoupons(await fetchAdminCoupons());
      } catch (error) {
        setAdminDataError(error instanceof Error ? error.message : 'دریافت کدهای تخفیف ناموفق بود.');
      }
    } catch (error) {
      setAdminDataError(error instanceof Error ? error.message : 'دریافت اطلاعات پنل ناموفق بود.');
    } finally {
      setRefreshingOrders(false);
    }
  };

  useEffect(() => {
    void loadAuthState();
  }, []);

  useEffect(() => {
    if (
      adminEmail &&
      (activeTab === 'orders' || activeTab === 'customers' || activeTab === 'coupons')
    ) {
      void loadAdminData();
    }
  }, [activeTab, adminEmail]);

  const kpiStats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = activeOrders.reduce((sum, o) => sum + o.totalToman, 0);
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const lowStockCount = products.filter((p) => p.stockQuantity <= 3).length;
    const totalUnits = products.reduce((sum, p) => sum + Math.max(0, p.stockQuantity), 0);
    return { totalRevenue, pendingCount, lowStockCount, totalUnits };
  }, [orders, products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (lowStockOnly && p.stockQuantity > 3) return false;
      if (!q) return true;
      return (
        p.nameFa.toLowerCase().includes(q) ||
        p.descriptionFa.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [products, productSearch, lowStockOnly]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
      );
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      let email: string;
      if (authMode === 'express' && !claimed && !envPasscodeSet) {
        email = await claimFirstAdmin(loginEmail, loginPassword);
      } else {
        email = await loginAdmin(loginEmail, loginPassword);
      }
      setAdminEmail(email);
      setLoginPassword('');
      await loadAdminData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'خطا در احراز هویت');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = () => {
    clearAdminSession();
    setAdminEmail(null);
  };

  const openNewProduct = () => {
    setEditingProduct({
      nameFa: '',
      descriptionFa: '',
      categorySlug: categories[0]?.slug || 'jeans',
      priceToman: 2500000,
      discountPriceToman: null,
      fabricInfo: '',
      specifications: [],
      colors: [{ nameFa: 'مشکی زغالی', hex: '#161619' }],
      sizes: ['30', '31', '32', '33', '34', '36'],
      stockQuantity: 10,
      images: [],
      modelGlbUrl: '',
      triposrStatus: 'none',
      triposrViews: {},
      isDemo: false,
      isFeatured: true,
    });
    setSizesInput('30, 31, 32, 33, 34, 36');
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct({ ...p });
    setSizesInput(p.sizes.join(', '));
    setNewSpecLabel('');
    setNewSpecValue('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingProduct(true);
    try {
      const sizes = sizesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const specs = [...(editingProduct.specifications || [])];
      if (newSpecLabel.trim() && newSpecValue.trim()) {
        specs.push({ label: newSpecLabel.trim(), value: newSpecValue.trim() });
      }
      await saveProduct({
        ...editingProduct,
        specifications: specs,
        sizes: sizes.length ? sizes : ['Free'],
      });
      setNewSpecLabel('');
      setNewSpecValue('');
      await onRefreshStore();
      setEditingProduct(null);
      showToast('محصول با موفقیت ذخیره شد.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره محصول');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteProduct(id);
      await onRefreshStore();
      showToast('محصول حذف شد.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در حذف محصول');
    }
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;
    try {
      const url = await uploadAssetFile(file, 'image');
      setEditingProduct({
        ...editingProduct,
        images: [...(editingProduct.images || []), url],
      });
      showToast('تصویر با موفقیت بارگذاری شد.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در آپلود فایل');
    }
  };

  const handleSaveOrderDetails = async (
    order: Order,
    overrideStatus?: OrderStatus,
  ) => {
    const nextStatus = overrideStatus ?? statusDrafts[order.id] ?? order.status;
    const nextPostal = postalDrafts[order.id] ?? order.trackingPostalCode ?? '';
    setSavingOrderId(order.id);
    try {
      const updated = await updateOrderStatus(order.id, nextStatus, nextPostal.trim());
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      setStatusDrafts((prev) => ({ ...prev, [order.id]: updated.status }));
      setPostalDrafts((prev) => ({ ...prev, [order.id]: updated.trackingPostalCode || '' }));
      showToast(
        `وضعیت سفارش به «${ORDER_STATUS_LABELS[updated.status]}»${updated.trackingPostalCode ? ' و کد رهگیری پستی' : ''} ذخیره شد.`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در به‌روزرسانی سفارش');
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateStoreSettings(settingsForm);
      await onRefreshStore();
      showToast('تمامی تنظیمات فروشگاه ذخیره شد.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات');
    } finally {
      setSavingSettings(false);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 text-center text-sm text-[#C8C2B6]">
        در حال بررسی وضعیت احراز هویت مدیر...
      </div>
    );
  }

  // Real Admin Login / First-Run Claim Screen
  if (!adminEmail) {
    const isFirstClaim = authMode === 'express' && !claimed && !envPasscodeSet;

    return (
      <div className="max-w-md mx-auto my-14 px-4">
        <form
          onSubmit={handleAuthSubmit}
          className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-7 space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#C9A96E]/15 text-[#C9A96E]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#F3EFE6]">
                {isFirstClaim ? 'تعریف اولین مدیر فروشگاه' : 'ورود به پنل مدیریت'}
              </h1>
              <p className="text-xs text-[#B8B2A6]">
                {authMode === 'supabase'
                  ? 'احراز هویت امن از طریق Supabase Auth'
                  : isFirstClaim
                    ? 'برای نخستین بار ایمیل و رمز عبور مدیر را ثبت کنید.'
                    : 'وارد حساب مدیر تاییدشده شوید.'}
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200">
              {authError}
            </div>
          )}

          {(!envPasscodeSet || authMode === 'supabase') && (
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1.5">ایمیل مدیر</label>
              <input
                required
                type="email"
                dir="ltr"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@blackjean.ir"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left focus:outline-none focus:border-[#C9A96E]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-[#C8C2B6] mb-1.5">
              {isFirstClaim ? 'رمز عبور جدید (حداقل ۸ کاراکتر)' : 'رمز عبور'}
            </label>
            <input
              required
              type="password"
              dir="ltr"
              minLength={isFirstClaim ? 8 : 1}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left focus:outline-none focus:border-[#C9A96E]"
            />
          </div>

          <button
            type="submit"
            disabled={authSubmitting}
            className="w-full py-3 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] disabled:opacity-50 text-[#111113] font-semibold text-sm cursor-pointer"
          >
            {authSubmitting
              ? 'در حال بررسی...'
              : isFirstClaim
                ? 'ثبت مدیر و ورود به پنل'
                : 'ورود امن به داشبورد'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#F3EFE6]/10">
        <div>
          <p className="text-xs text-[#C9A96E]">داشبورد مدیریت {storeSettings.storeName}</p>
          <h1 className="text-2xl font-bold text-[#F3EFE6]">مدیریت جامع فروشگاه و محصولات</h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[#B8B2A6] font-numeric">{adminEmail}</span>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#272730] text-xs text-[#F3EFE6] border border-[#F3EFE6]/12 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-[#C9A96E]" />
            خروج
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-lg bg-[#C9A96E]/15 border border-[#C9A96E]/40 text-xs text-[#F3EFE6]">
          {toast}
        </div>
      )}

      {adminDataError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/35 bg-red-950/35 p-3.5 text-xs text-red-200">
          <span>{adminDataError}</span>
          <button type="button" onClick={() => void loadAdminData()} disabled={refreshingOrders} className="rounded-md border border-red-300/30 px-3 py-1.5 hover:bg-red-900/40 disabled:opacity-50">
            تلاش دوباره
          </button>
        </div>
      )}

      {/* Executive KPI Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#B8B2A6]">
            <span>مجموع فروش تاییدشده</span>
            <Wallet className="w-4 h-4 text-[#C9A96E]" />
          </div>
          <div className="text-lg font-bold text-[#F3EFE6] tabular-nums">
            {formatToman(kpiStats.totalRevenue)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setOrderStatusFilter(kpiStats.pendingCount > 0 ? 'pending' : 'all');
            setActiveTab('orders');
          }}
          className="text-right p-4 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 hover:border-[#C9A96E]/45 transition-colors space-y-1.5 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#B8B2A6]">
            <span>سفارش‌های ثبت‌شده</span>
            <ShoppingCart className="w-4 h-4 text-[#C9A96E]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-[#F3EFE6] tabular-nums">
              {toPersianDigits(orders.length)}
            </span>
            {kpiStats.pendingCount > 0 && (
              <span className="text-[11px] text-[#C9A96E]">
                ({toPersianDigits(kpiStats.pendingCount)} در انتظار تایید)
              </span>
            )}
          </div>
        </button>

        <div className="p-4 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#B8B2A6]">
            <span>تنوع و موجودی کل</span>
            <Package className="w-4 h-4 text-[#C9A96E]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-[#F3EFE6] tabular-nums">
              {toPersianDigits(products.length)} مدل
            </span>
            <span className="text-[11px] text-[#B8B2A6] tabular-nums">
              ({toPersianDigits(kpiStats.totalUnits)} عدد موجود)
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setLowStockOnly((v) => !v);
            setActiveTab('products');
          }}
          className={`text-right p-4 rounded-xl border transition-colors space-y-1.5 cursor-pointer ${
            kpiStats.lowStockCount > 0
              ? 'bg-amber-950/25 border-amber-500/35 hover:border-amber-400'
              : 'bg-[#18181C] border-[#F3EFE6]/10 hover:border-[#C9A96E]/45'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#B8B2A6]">
            <span>هشدار کمبود موجودی (≤۳)</span>
            <AlertTriangle
              className={`w-4 h-4 ${kpiStats.lowStockCount > 0 ? 'text-amber-400' : 'text-[#C9A96E]'}`}
            />
          </div>
          <div className="text-lg font-bold text-[#F3EFE6] tabular-nums">
            {toPersianDigits(kpiStats.lowStockCount)} محصول
          </div>
        </button>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 overflow-x-auto">
        {[
          { id: 'products', label: 'محصولات و موجودی', icon: Package },
          { id: 'orders', label: `سفارش‌ها (${toPersianDigits(orders.length)})`, icon: ShoppingCart },
          { id: 'customers', label: `مشتریان (${toPersianDigits(customers.length)})`, icon: Users },
          { id: 'coupons', label: `کدهای تخفیف (${toPersianDigits(coupons.length)})`, icon: Tag },
          { id: 'categories', label: 'دسته‌بندی، فرم‌ها و صفحه اول', icon: FolderKanban },
          { id: 'settings', label: 'اطلاعات فروشگاه و سیاست‌ها', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#C9A96E] text-[#111113] font-semibold'
                  : 'text-[#C8C2B6] hover:text-[#F3EFE6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PRODUCTS CRUD */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#F3EFE6]">
              کاتالوگ محصولات ({toPersianDigits(filteredProducts.length)} از {toPersianDigits(products.length)} مورد)
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8E897E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="جستجوی محصول..."
                  className="pr-8 pl-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] focus:outline-none focus:border-[#C9A96E]"
                />
              </div>

              <button
                type="button"
                onClick={() => setLowStockOnly((v) => !v)}
                className={`px-3 py-2 rounded-lg border text-xs cursor-pointer ${
                  lowStockOnly
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                    : 'border-[#F3EFE6]/12 bg-[#18181C] text-[#C8C2B6]'
                }`}
              >
                فقط کم‌موجود
              </button>

              <button
                onClick={openNewProduct}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                افزودن محصول جدید
              </button>
            </div>
          </div>

          {editingProduct && (
            <form
              onSubmit={handleSaveProduct}
              className="rounded-xl bg-[#18181C] border border-[#C9A96E]/40 p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#F3EFE6]/10 pb-3">
                <h3 className="text-base font-bold text-[#F3EFE6]">
                  {editingProduct.id ? 'ویرایش محصول' : 'ثبت محصول جدید'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="text-xs text-[#B8B2A6] hover:text-[#F3EFE6] cursor-pointer"
                >
                  انصراف
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1">نام محصول (فارسی) *</label>
                  <input
                    required
                    value={editingProduct.nameFa || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, nameFa: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1">دسته‌بندی</label>
                  <select
                    value={editingProduct.categorySlug || 'jeans'}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, categorySlug: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.nameFa}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1">قیمت اصلی (تومان) *</label>
                  <input
                    required
                    type="number"
                    min={0}
                    dir="ltr"
                    value={editingProduct.priceToman ?? 0}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, priceToman: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1">
                    قیمت با تخفیف (تومان — خالی بگذارید اگر ندارد)
                  </label>
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    value={editingProduct.discountPriceToman ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        discountPriceToman: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1">موجودی انبار *</label>
                  <input
                    required
                    type="number"
                    min={0}
                    dir="ltr"
                    value={editingProduct.stockQuantity ?? 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        stockQuantity: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#C8C2B6] mb-1">توضیحات محصول</label>
                <textarea
                  rows={3}
                  value={editingProduct.descriptionFa || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, descriptionFa: e.target.value })
                  }
                  placeholder="توضیحات کامل درباره برش، جنس، جزئیات دوخت و تن‌خور..."
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
                />
              </div>

              {/* Sizes & Colors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1">
                    سایزهای موجود (با کاما جدا کنید)
                  </label>
                  <input
                    dir="ltr"
                    value={sizesInput}
                    onChange={(e) => setSizesInput(e.target.value)}
                    placeholder="S, M, L, XL"
                    className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1">رنگ‌های موجود</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {(editingProduct.colors || []).map((c: ProductColor, idx: number) => (
                      <span
                        key={`${c.nameFa}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#111113] border border-[#F3EFE6]/15 text-xs"
                      >
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: c.hex }}
                        />
                        {c.nameFa}
                        {c.imageUrl && (
                          <span className="text-[10px] text-[#C9A96E]">(با تصویر)</span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              colors: (editingProduct.colors || []).filter((_, i) => i !== idx),
                            })
                          }
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={newColorName}
                      onChange={(e) => setNewColorName(e.target.value)}
                      placeholder="نام رنگ (مثلاً: عاجی)"
                      className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                    />
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      className="w-10 h-8 rounded bg-[#111113] border border-[#F3EFE6]/12 cursor-pointer"
                    />
                    {(editingProduct.images || []).length > 0 && (
                      <select
                        value={newColorImageUrl}
                        onChange={(e) => setNewColorImageUrl(e.target.value)}
                        className="px-2.5 py-1.5 rounded bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                      >
                        <option value="">تصویر مرتبط (اختیاری)</option>
                        {(editingProduct.images || []).map((img, i) => (
                          <option key={`${img}-${i}`} value={img}>
                            تصویر {toPersianDigits(i + 1)}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!newColorName.trim()) return;
                        setEditingProduct({
                          ...editingProduct,
                          colors: [
                            ...(editingProduct.colors || []),
                            {
                              nameFa: newColorName.trim(),
                              hex: newColorHex,
                              ...(newColorImageUrl ? { imageUrl: newColorImageUrl } : {}),
                            },
                          ],
                        });
                        setNewColorName('');
                        setNewColorImageUrl('');
                      }}
                      className="px-3 py-1.5 rounded bg-[#23232A] text-xs text-[#C9A96E] cursor-pointer"
                    >
                      افزودن رنگ
                    </button>
                  </div>
                </div>
              </div>

              {/* Technical Specifications */}
              <div className="space-y-2">
                <label className="block text-xs text-[#C8C2B6]">مشخصات فنی</label>
                {(editingProduct.specifications || []).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {(editingProduct.specifications || []).map((sp: ProductSpec, i: number) => (
                      <span
                        key={`${sp.label}-${i}`}
                        className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                      >
                        {sp.label}: {sp.value}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    specifications: (prev.specifications || []).filter(
                                      (_, idx) => idx !== i,
                                    ),
                                  }
                                : prev,
                            )
                          }
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <input
                    value={newSpecLabel}
                    onChange={(e) => setNewSpecLabel(e.target.value)}
                    placeholder="عنوان (مثلاً: گرماژ)"
                    className="px-3 py-1.5 rounded bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                  />
                  <input
                    value={newSpecValue}
                    onChange={(e) => setNewSpecValue(e.target.value)}
                    placeholder="مقدار (مثلاً: ۳۲۰ گرم)"
                    className="px-3 py-1.5 rounded bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSpecLabel.trim() || !newSpecValue.trim()) {
                        showToast('لطفاً عنوان و مقدار ویژگی را وارد کنید.');
                        return;
                      }
                      const label = newSpecLabel.trim();
                      const value = newSpecValue.trim();
                      setEditingProduct((prev) =>
                        prev
                          ? {
                              ...prev,
                              specifications: [...(prev.specifications || []), { label, value }],
                            }
                          : prev,
                      );
                      setNewSpecLabel('');
                      setNewSpecValue('');
                    }}
                    className="px-3 py-1.5 rounded bg-[#23232A] hover:bg-[#2E2E38] text-xs text-[#C9A96E] cursor-pointer"
                  >
                    افزودن ویژگی
                  </button>
                </div>
              </div>

              {/* Images Upload */}
              <div className="pt-2 border-t border-[#F3EFE6]/10 space-y-2">
                <label className="block text-xs text-[#C8C2B6]">تصاویر محصول</label>
                <div className="flex flex-wrap gap-2">
                  {(editingProduct.images || []).map((img, i) => (
                    <div
                      key={`${img}-${i}`}
                      className="relative w-16 h-16 rounded overflow-hidden border border-[#F3EFE6]/15"
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            ...editingProduct,
                            images: (editingProduct.images || []).filter((_, idx) => idx !== i),
                          })
                        }
                        className="absolute top-0 right-0 bg-black/75 text-red-300 text-xs px-1 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#23232A] hover:bg-[#2C2C34] text-xs text-[#F3EFE6] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#C9A96E]" />
                  آپلود تصویر جدید
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleProductImageUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#F3EFE6]/10">
                <label className="inline-flex items-center gap-2 text-xs text-[#C8C2B6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isDemo)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isDemo: e.target.checked })
                    }
                    className="accent-[#C9A96E]"
                  />
                  علامت‌گذاری به‌عنوان داده نمایشی (Demo)
                </label>

                <button
                  type="submit"
                  disabled={savingProduct}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savingProduct ? 'در حال ذخیره...' : 'ذخیره محصول'}
                </button>
              </div>
            </form>
          )}

          {/* Products Table */}
          <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#141418] text-[#B8B2A6] border-b border-[#F3EFE6]/10">
                <tr>
                  <th className="py-3.5 px-4">محصول</th>
                  <th className="py-3.5 px-4">دسته</th>
                  <th className="py-3.5 px-4">قیمت</th>
                  <th className="py-3.5 px-4">موجودی</th>
                  <th className="py-3.5 px-4">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EFE6]/8">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#1E1E24]/60">
                    <td className="py-3.5 px-4 font-medium text-[#F3EFE6]">
                      <div className="flex items-center gap-3">
                        {p.images[0] ? (
                          <img
                            src={p.images[0]}
                            alt=""
                            className="w-9 h-9 rounded-md object-cover border border-[#F3EFE6]/10 shrink-0"
                          />
                        ) : null}
                        <div>
                          <span>{p.nameFa}</span>
                          {p.isDemo && (
                            <span className="mr-2 text-[11px] text-[#C9A96E]">(نمایشی)</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#C8C2B6]">
                      {categories.find((c) => c.slug === p.categorySlug)?.nameFa || p.categorySlug}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-[#F3EFE6]">
                      {formatToman(p.discountPriceToman ?? p.priceToman)}
                    </td>
                    <td
                      className={`py-3.5 px-4 tabular-nums ${
                        p.stockQuantity <= 3 ? 'text-amber-300 font-semibold' : 'text-[#C8C2B6]'
                      }`}
                    >
                      {toPersianDigits(p.stockQuantity)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => openEditProduct(p)}
                          className="text-[#C9A96E] hover:underline cursor-pointer"
                        >
                          ویرایش
                        </button>
                        <button
                          onClick={() => void handleDeleteProduct(p.id)}
                          aria-label="حذف محصول"
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ORDERS MANAGEMENT */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#F3EFE6]">مدیریت سفارش‌های ثبت‌شده</h2>
              <p className="text-xs text-[#B8B2A6]">
                تمامی سفارش‌های ثبت‌شده توسط مشتریان بلافاصله اینجا نمایش داده می‌شوند.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8E897E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="کد سفارش، نام یا موبایل..."
                  className="pr-8 pl-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] focus:outline-none focus:border-[#C9A96E]"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadAdminData()}
                disabled={refreshingOrders}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#272730] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#C9A96E] ${refreshingOrders ? 'animate-spin' : ''}`} />
                بروزرسانی سفارش‌ها
              </button>
            </div>
          </div>

          {/* Order Status Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <button
              type="button"
              onClick={() => setOrderStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg border whitespace-nowrap cursor-pointer ${
                orderStatusFilter === 'all'
                  ? 'bg-[#C9A96E] border-[#C9A96E] text-[#111113] font-semibold'
                  : 'bg-[#18181C] border-[#F3EFE6]/10 text-[#C8C2B6]'
              }`}
            >
              همه ({toPersianDigits(orders.length)})
            </button>
            {(Object.entries(ORDER_STATUS_LABELS) as Array<[OrderStatus, string]>).map(
              ([st, label]) => {
                const count = orders.filter((o) => o.status === st).length;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg border whitespace-nowrap cursor-pointer ${
                      orderStatusFilter === st
                        ? 'bg-[#C9A96E] border-[#C9A96E] text-[#111113] font-semibold'
                        : 'bg-[#18181C] border-[#F3EFE6]/10 text-[#C8C2B6] hover:text-[#F3EFE6]'
                    }`}
                  >
                    {label} ({toPersianDigits(count)})
                  </button>
                );
              },
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 p-12 text-center text-sm text-[#B8B2A6]">
              {orders.length === 0
                ? 'هنوز سفارشی ثبت نشده است.'
                : 'سفارشی با فیلتر انتخاب‌شده یافت نشد.'}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const draftStatus = statusDrafts[order.id] ?? order.status;
                const draftPostal = postalDrafts[order.id] ?? order.trackingPostalCode ?? '';
                const hasChanges =
                  draftStatus !== order.status ||
                  draftPostal.trim() !== (order.trackingPostalCode || '').trim();

                return (
                  <div
                    key={order.id}
                    className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F3EFE6]/10 pb-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-numeric font-bold text-[#C9A96E]">
                          {order.orderCode}
                        </span>
                        <span className="text-xs text-[#B8B2A6]">
                          {formatPersianDate(order.createdAt)}
                        </span>
                        <span className="px-2.5 py-1 rounded bg-[#23232A] text-[11px] text-[#F3EFE6]">
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-[#F3EFE6] tabular-nums">
                        {formatToman(order.totalToman)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#C8C2B6]">
                      <div className="space-y-1.5">
                        <div>
                          مشتری: <span className="text-[#F3EFE6] font-medium">{order.customerName}</span>{' '}
                          (<span className="font-numeric">{order.customerPhone}</span>)
                        </div>
                        <div>
                          نشانی: {order.city} — {order.deliveryAddress}
                          {order.postalCode && (
                            <span className="mr-2 font-numeric text-[#B8B2A6]">
                              (کد پستی مقصد: {toPersianDigits(order.postalCode)})
                            </span>
                          )}
                        </div>
                        <div>
                          پرداخت:{' '}
                          <span className="text-[#F3EFE6]">
                            {order.paymentMethod === 'cod' ? 'پرداخت در محل' : 'کارت به کارت / انتقال بانکی'}
                          </span>
                        </div>
                        {order.paymentNote && (
                          <div className="text-[#B8B2A6]">یادداشت/کد پیگیری بانکی: {order.paymentNote}</div>
                        )}
                        {order.discountCode && (
                          <div className="text-emerald-400">
                            کد تخفیف اعمال‌شده: <span className="font-numeric">{order.discountCode}</span> (
                            {formatToman(order.discountAmountToman || 0)} کسر شده)
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {order.items.map((item, idx) => (
                          <div key={`${item.productId}-${idx}`} className="flex items-center justify-between gap-2">
                            <span>
                              • {item.productName} ({item.colorName}، سایز {item.size}) ×{' '}
                              {toPersianDigits(item.quantity)}
                            </span>
                            <span className="tabular-nums text-[#F3EFE6]">
                              {formatToman(item.unitPriceToman * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Bank Transfer Receipt Image Thumbnail */}
                    {order.receiptImageUrl && (
                      <div className="p-3 rounded-lg bg-[#111113] border border-[#C9A96E]/30 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={sanitizeUrl(order.receiptImageUrl)}
                            alt="فیش واریزی"
                            className="w-12 h-12 rounded object-cover border border-[#F3EFE6]/15"
                          />
                          <div className="text-xs">
                            <div className="text-[#F3EFE6] font-medium">تصویر فیش واریزی مشتری</div>
                            <div className="text-[#B8B2A6]">جهت بررسی و تایید پرداخت کلیک کنید</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEnlargedReceiptUrl(sanitizeUrl(order.receiptImageUrl))}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#2C2C36] text-xs text-[#C9A96E] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          مشاهده بزرگ‌تر
                        </button>
                      </div>
                    )}

                    {/* Status & Postal Tracking Code Controls */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveOrderDetails(order);
                      }}
                      className="p-3.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/10 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                    >
                      <div className="md:col-span-4">
                        <label className="block text-[11px] text-[#B8B2A6] mb-1">
                          تغییر وضعیت سفارش (ذخیره خودکار)
                        </label>
                        <select
                          value={draftStatus}
                          disabled={savingOrderId === order.id}
                          onChange={(e) => {
                            const chosen = e.target.value as OrderStatus;
                            setStatusDrafts((prev) => ({
                              ...prev,
                              [order.id]: chosen,
                            }));
                            void handleSaveOrderDetails(order, chosen);
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/15 text-xs text-[#F3EFE6] focus:outline-none focus:border-[#C9A96E]"
                        >
                          {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-5">
                        <label className="flex items-center gap-1 text-[11px] text-[#B8B2A6] mb-1">
                          <Truck className="w-3.5 h-3.5 text-[#C9A96E]" />
                          کد رهگیری پستی / مرسوله (ارسال به مشتری)
                        </label>
                        <input
                          dir="ltr"
                          value={draftPostal}
                          onChange={(e) =>
                            setPostalDrafts((prev) => ({
                              ...prev,
                              [order.id]: e.target.value,
                            }))
                          }
                          placeholder="مثلاً: 19485002391000485"
                          className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/15 text-xs text-[#F3EFE6] text-left font-numeric focus:outline-none focus:border-[#C9A96E]"
                        />
                      </div>

                      <div className="md:col-span-3">
                        <button
                          type="submit"
                          disabled={savingOrderId === order.id}
                          className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                            hasChanges
                              ? 'bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113]'
                              : 'bg-[#23232A] hover:bg-[#2C2C36] text-[#F3EFE6] border border-[#F3EFE6]/12'
                          }`}
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingOrderId === order.id ? 'در حال ثبت...' : 'ذخیره کد پستی و وضعیت'}
                        </button>
                      </div>
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CUSTOMERS */}
      {activeTab === 'customers' && (
        <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 overflow-x-auto">
          {customers.length === 0 ? (
            <div className="p-12 text-center text-sm text-[#B8B2A6]">
              اطلاعات مشتریان پس از ثبت اولین سفارش نمایش داده می‌شود.
            </div>
          ) : (
            <table className="w-full text-right text-xs">
              <thead className="bg-[#141418] text-[#B8B2A6] border-b border-[#F3EFE6]/10">
                <tr>
                  <th className="py-3.5 px-4">نام مشتری</th>
                  <th className="py-3.5 px-4">شماره تماس</th>
                  <th className="py-3.5 px-4">شهر</th>
                  <th className="py-3.5 px-4">تعداد سفارش</th>
                  <th className="py-3.5 px-4">مجموع خرید</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EFE6]/8">
                {customers.map((c) => (
                  <tr key={c.customerPhone}>
                    <td className="py-3.5 px-4 text-[#F3EFE6] font-medium">{c.customerName}</td>
                    <td className="py-3.5 px-4 font-numeric text-[#C8C2B6]">{c.customerPhone}</td>
                    <td className="py-3.5 px-4 text-[#C8C2B6]">{c.city}</td>
                    <td className="py-3.5 px-4 tabular-nums">{toPersianDigits(c.ordersCount)}</td>
                    <td className="py-3.5 px-4 tabular-nums text-[#C9A96E]">
                      {formatToman(c.totalSpentToman)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 5: COUPONS MANAGEMENT */}
      {activeTab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const updated = await createAdminCoupon({
                  code: newCouponCode.trim().toUpperCase(),
                  percent: Number(newCouponPercent),
                  minOrderToman: Number(newCouponMinOrder),
                });
                setCoupons(updated);
                setNewCouponCode('');
                showToast('کد تخفیف جدید ایجاد شد.');
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'خطا در ثبت کد تخفیف');
              }
            }}
            className="lg:col-span-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-[#F3EFE6]">ایجاد کد تخفیف جدید</h2>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">کد تخفیف (حروف انگلیسی)</label>
              <input
                required
                dir="ltr"
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                placeholder="BJ20"
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] text-left font-numeric"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#C8C2B6] mb-1">درصد تخفیف (٪)</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={90}
                  dir="ltr"
                  value={newCouponPercent}
                  onChange={(e) => setNewCouponPercent(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] text-left"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8C2B6] mb-1">حداقل خرید (تومان)</label>
                <input
                  required
                  type="number"
                  min={0}
                  step={100000}
                  dir="ltr"
                  value={newCouponMinOrder}
                  onChange={(e) => setNewCouponMinOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] text-left"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold cursor-pointer"
            >
              ثبت کد تخفیف
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-4">
            <h2 className="text-base font-bold text-[#F3EFE6]">کدهای تخفیف فعال و غیرفعال</h2>
            {coupons.length === 0 ? (
              <p className="text-xs text-[#B8B2A6]">هنوز کد تخفیفی تعریف نشده است.</p>
            ) : (
              <div className="space-y-2.5">
                {coupons.map((cpn) => (
                  <div
                    key={cpn.id}
                    className="p-3.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-numeric font-bold text-[#C9A96E]">{cpn.code}</span>
                        <span className="px-2 py-0.5 rounded bg-[#C9A96E]/15 text-[#C9A96E]">
                          {toPersianDigits(cpn.percent)}٪ تخفیف
                        </span>
                      </div>
                      <div className="text-[#B8B2A6]">
                        حداقل مبلغ سبد: {formatToman(cpn.minOrderToman)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const updated = await toggleAdminCoupon(cpn.id, !cpn.active);
                            setCoupons(updated);
                            showToast(cpn.active ? 'کد تخفیف غیرفعال شد.' : 'کد تخفیف فعال شد.');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'خطا در تغییر وضعیت');
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                          cpn.active
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-[#23232A] text-[#B8B2A6]'
                        }`}
                      >
                        {cpn.active ? 'فعال' : 'غیرفعال'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const updated = await deleteAdminCoupon(cpn.id);
                            setCoupons(updated);
                            showToast('کد تخفیف حذف شد.');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'خطا در حذف کد');
                          }
                        }}
                        aria-label="حذف کد تخفیف"
                        className="p-1.5 text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: CATEGORIES, BANNERS & FULL HOMEPAGE LAYOUT */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-4">
              <h2 className="text-base font-bold text-[#F3EFE6]">مدیریت دسته‌بندی‌های شلوار</h2>
              <div className="space-y-2">
                {categories.map((cat) =>
                  editingCategory?.slug === cat.slug ? (
                    <form
                      key={cat.slug}
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          await saveCategory(editingCategory, false);
                          setEditingCategory(null);
                          await onRefreshStore();
                          showToast('دسته‌بندی ویرایش شد.');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'خطا در ویرایش دسته‌بندی');
                        }
                      }}
                      className="p-3 rounded-lg bg-[#111113] border border-[#C9A96E]/45 space-y-2 text-xs"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          required
                          value={editingCategory.nameFa}
                          onChange={(e) =>
                            setEditingCategory({ ...editingCategory, nameFa: e.target.value })
                          }
                          placeholder="نام دسته‌بندی"
                          className="px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                        />
                        <input
                          value={editingCategory.descriptionFa}
                          onChange={(e) =>
                            setEditingCategory({ ...editingCategory, descriptionFa: e.target.value })
                          }
                          placeholder="توضیح کوتاه"
                          className="px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded bg-[#C9A96E] text-[#111113] font-semibold cursor-pointer"
                        >
                          ذخیره
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCategory(null)}
                          className="px-3 py-1.5 rounded bg-[#23232A] text-[#C8C2B6] cursor-pointer"
                        >
                          انصراف
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      key={cat.slug}
                      className="p-3 rounded-lg bg-[#111113] border border-[#F3EFE6]/10 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div>
                          <span className="font-semibold text-[#F3EFE6]">{cat.nameFa}</span>
                          <span className="text-[#8E897E] mr-2 font-numeric">({cat.slug})</span>
                        </div>
                        {cat.descriptionFa && (
                          <div className="text-[11px] text-[#B8B2A6] mt-0.5">{cat.descriptionFa}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingCategory({ ...cat })}
                          className="inline-flex items-center gap-1 text-[#C9A96E] hover:underline cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          ویرایش
                        </button>
                        <button
                          onClick={async () => {
                            try {
                              await deleteCategory(cat.slug);
                              await onRefreshStore();
                              showToast('دسته‌بندی حذف شد.');
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'خطا در حذف');
                            }
                          }}
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  ),
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await saveCategory(
                      {
                        slug: newCatSlug,
                        nameFa: newCatName,
                        descriptionFa: newCatDesc,
                        sortOrder: categories.length + 1,
                      },
                      true,
                    );
                    setNewCatSlug('');
                    setNewCatName('');
                    setNewCatDesc('');
                    await onRefreshStore();
                    showToast('دسته‌بندی جدید اضافه شد.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'خطا در ثبت دسته');
                  }
                }}
                className="pt-3 border-t border-[#F3EFE6]/10 space-y-3"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="نام فارسی (مثلاً: مام فیت)"
                    className="px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                  />
                  <input
                    required
                    dir="ltr"
                    value={newCatSlug}
                    onChange={(e) => setNewCatSlug(e.target.value)}
                    placeholder="slug (e.g. mom-fit)"
                    className="px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] text-left"
                  />
                </div>
                <input
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="توضیح کوتاه دسته‌بندی (اختیاری)"
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#C9A96E] text-[#111113] text-xs font-semibold cursor-pointer"
                >
                  افزودن دسته‌بندی
                </button>
              </form>
            </div>

            <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#F3EFE6]">بنر اصلی و متن‌های صفحه نخست</h2>
                <Layers className="w-4 h-4 text-[#C9A96E]" />
              </div>
              {settingsForm.heroBanners.map((banner, idx) => (
                <div key={banner.id} className="space-y-3 p-4 rounded-lg bg-[#111113] border border-[#F3EFE6]/10">
                  <input
                    value={banner.title}
                    onChange={(e) => {
                      const updated = [...settingsForm.heroBanners];
                      updated[idx] = { ...banner, title: e.target.value };
                      setSettingsForm({ ...settingsForm, heroBanners: updated });
                    }}
                    placeholder="تیتر بنر"
                    className="w-full px-3 py-2 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                  />
                  <textarea
                    rows={2}
                    value={banner.subtitle}
                    onChange={(e) => {
                      const updated = [...settingsForm.heroBanners];
                      updated[idx] = { ...banner, subtitle: e.target.value };
                      setSettingsForm({ ...settingsForm, heroBanners: updated });
                    }}
                    placeholder="توضیح زیرتیتر"
                    className="w-full px-3 py-2 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={banner.ctaText}
                      onChange={(e) => {
                        const updated = [...settingsForm.heroBanners];
                        updated[idx] = { ...banner, ctaText: e.target.value };
                        setSettingsForm({ ...settingsForm, heroBanners: updated });
                      }}
                      placeholder="متن دکمه"
                      className="px-3 py-2 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
                    />
                    <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded bg-[#23232A] text-xs text-[#C9A96E] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      تغییر تصویر بنر
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await uploadAssetFile(f, 'image');
                          const updated = [...settingsForm.heroBanners];
                          updated[idx] = { ...banner, imageUrl: url };
                          setSettingsForm({ ...settingsForm, heroBanners: updated });
                          showToast('تصویر بنر بارگذاری شد؛ دکمه ذخیره را بزنید.');
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <label className="block text-[11px] text-[#B8B2A6] mb-1">
                    زیرنویس انگلیسی بالای بنر
                  </label>
                  <input
                    dir="ltr"
                    value={settingsForm.siteTexts?.heroEditionEyebrow || ''}
                    onChange={(e) => updateSiteText('heroEditionEyebrow', e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#B8B2A6] mb-1">
                    متن دکمه دوم بنر (درباره ما / آزمایشگاه فیت)
                  </label>
                  <input
                    value={settingsForm.siteTexts?.heroSecondaryCta || ''}
                    onChange={(e) => updateSiteText('heroSecondaryCta', e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-[#B8B2A6] mb-1">
                    توضیح پایین تصویر بنر اصلی
                  </label>
                  <input
                    value={settingsForm.siteTexts?.heroEditionLine || ''}
                    onChange={(e) => updateSiteText('heroEditionLine', e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                  />
                </div>
              </div>

              {/* Quick Editor for Lookbook & Catalog Section Texts */}
              <div className="pt-4 border-t border-[#F3EFE6]/10 space-y-3">
                <h3 className="text-sm font-bold text-[#C9A96E]">
                  متن‌های بخش لوک‌بوک و کاتالوگ صفحه اصلی
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] text-[#B8B2A6] mb-1">
                      زیرتیتر بالای لوک‌بوک
                    </label>
                    <input
                      value={settingsForm.siteTexts?.lookbookEyebrow || ''}
                      onChange={(e) => updateSiteText('lookbookEyebrow', e.target.value)}
                      className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B8B2A6] mb-1">
                      تیتر اصلی لوک‌بوک
                    </label>
                    <input
                      value={settingsForm.siteTexts?.lookbookTitle || ''}
                      onChange={(e) => updateSiteText('lookbookTitle', e.target.value)}
                      className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B8B2A6] mb-1">
                      متن دکمه مشاهده تمام کلکسیون
                    </label>
                    <input
                      value={settingsForm.siteTexts?.lookbookCta || ''}
                      onChange={(e) => updateSiteText('lookbookCta', e.target.value)}
                      className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B8B2A6] mb-1">
                      برچسب قطعه شاخص لوک‌بوک
                    </label>
                    <input
                      value={settingsForm.siteTexts?.lookbookHighlightLabel || ''}
                      onChange={(e) => updateSiteText('lookbookHighlightLabel', e.target.value)}
                      className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B8B2A6] mb-1">
                      دکمه روی کارت اصلی لوک‌بوک
                    </label>
                    <input
                      value={settingsForm.siteTexts?.lookbookHighlightCta || ''}
                      onChange={(e) => updateSiteText('lookbookHighlightCta', e.target.value)}
                      className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B8B2A6] mb-1">
                      زیرتیتر بالای کاتالوگ
                    </label>
                    <input
                      value={settingsForm.siteTexts?.catalogEyebrow || ''}
                      onChange={(e) => updateSiteText('catalogEyebrow', e.target.value)}
                      className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[#B8B2A6] mb-1">
                      تیتر اصلی کاتالوگ محصولات
                    </label>
                    <input
                      value={settingsForm.siteTexts?.catalogTitle || ''}
                      onChange={(e) => updateSiteText('catalogTitle', e.target.value)}
                      className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={savingSettings}
                onClick={() => void persistHomepageLayout('بنر و متن‌های صفحه نخست ذخیره شد.')}
                className="px-5 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold cursor-pointer"
              >
                {savingSettings ? 'در حال ذخیره...' : 'ذخیره بنر و متن‌های صفحه نخست'}
              </button>
            </div>
          </div>

          {/* SECTION A: SILHOUETTE CARDS EDITOR */}
          <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EFE6]/10 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#F3EFE6] flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-[#C9A96E]" />
                  بخش «مرور بر اساس فرم و برش شلوار»
                </h2>
                <p className="text-xs text-[#B8B2A6] mt-1">
                  کارت‌های برش شلوار (راسته، مام فیت، بگ، پارچه‌ای، کارگو یا موارد جدید) و تصاویر آن‌ها را کامل ویرایش کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const list: SilhouetteCardConfig[] = [
                    ...(settingsForm.siteTexts?.silhouetteCards || []),
                    {
                      id: `cut-${Date.now().toString(36)}`,
                      title: 'مدل برش جدید',
                      enSubtitle: 'NEW SILHOUETTE',
                      specLine: 'توضیح کوتاه جنس و برش',
                      image: '/src/assets/images/cut_black_slim_selvedge_1797467185395.jpg',
                      targetSlug: categories[0]?.slug || 'jeans',
                    },
                  ];
                  updateSiteText('silhouetteCards', list);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#23232A] hover:bg-[#2E2E36] text-xs text-[#C9A96E] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                افزودن کارت برش جدید
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">برچسب انگلیسی بخش</label>
                <input
                  dir="ltr"
                  value={settingsForm.siteTexts?.silhouettesEyebrow || ''}
                  onChange={(e) => updateSiteText('silhouettesEyebrow', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر اصلی بخش</label>
                <input
                  value={settingsForm.siteTexts?.silhouettesTitle || ''}
                  onChange={(e) => updateSiteText('silhouettesTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">توضیح کوتاه بالای کارت‌ها</label>
                <input
                  value={settingsForm.siteTexts?.silhouettesSubtitle || ''}
                  onChange={(e) => updateSiteText('silhouettesSubtitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {(settingsForm.siteTexts?.silhouetteCards || []).map((card, idx) => (
                <div
                  key={`${card.id}-${idx}`}
                  className="rounded-xl bg-[#111113] border border-[#F3EFE6]/10 p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#C9A96E]">
                      کارت {toPersianDigits(idx + 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = (settingsForm.siteTexts?.silhouetteCards || []).filter(
                          (_, i) => i !== idx,
                        );
                        updateSiteText('silhouetteCards', updated);
                      }}
                      className="text-red-400 hover:text-red-300 text-[11px] cursor-pointer"
                    >
                      حذف کارت
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    {card.image && (
                      <img
                        src={card.image}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-16 rounded-lg object-cover border border-[#F3EFE6]/12 shrink-0"
                      />
                    )}
                    <div className="flex-1 space-y-2">
                      <input
                        value={card.title}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.silhouetteCards || [])];
                          updated[idx] = { ...card, title: e.target.value };
                          updateSiteText('silhouetteCards', updated);
                        }}
                        placeholder="عنوان فارسی (مثلاً: جین مام فیت مردانه)"
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      />
                      <input
                        dir="ltr"
                        value={card.enSubtitle}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.silhouetteCards || [])];
                          updated[idx] = { ...card, enSubtitle: e.target.value };
                          updateSiteText('silhouetteCards', updated);
                        }}
                        placeholder="MENS MOM FIT"
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                      />
                    </div>
                  </div>

                  <input
                    value={card.specLine}
                    onChange={(e) => {
                      const updated = [...(settingsForm.siteTexts?.silhouetteCards || [])];
                      updated[idx] = { ...card, specLine: e.target.value };
                      updateSiteText('silhouetteCards', updated);
                    }}
                    placeholder="مشخصات کوتاه روی کارت"
                    className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={card.targetSlug}
                      onChange={(e) => {
                        const updated = [...(settingsForm.siteTexts?.silhouetteCards || [])];
                        updated[idx] = { ...card, targetSlug: e.target.value };
                        updateSiteText('silhouetteCards', updated);
                      }}
                      className="px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    >
                      {categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          لینک به: {c.nameFa}
                        </option>
                      ))}
                      <option value="all">همه محصولات</option>
                    </select>

                    <label className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-[#23232A] hover:bg-[#2C2C35] text-[#C9A96E] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      تغییر عکس
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await uploadAssetFile(f, 'image');
                          const updated = [...(settingsForm.siteTexts?.silhouetteCards || [])];
                          updated[idx] = { ...card, image: url };
                          updateSiteText('silhouetteCards', updated);
                          showToast('تصویر کارت بارگذاری شد؛ دکمه ذخیره را بزنید.');
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <input
                    dir="ltr"
                    value={card.image}
                    onChange={(e) => {
                      const updated = [...(settingsForm.siteTexts?.silhouetteCards || [])];
                      updated[idx] = { ...card, image: e.target.value };
                      updateSiteText('silhouetteCards', updated);
                    }}
                    placeholder="آدرس تصویر کارت"
                    className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[11px] text-[#B8B2A6] text-left"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* SECTION B: FIT LAB PROFILES EDITOR (INCLUDING MOM FIT) */}
          <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EFE6]/10 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#F3EFE6] flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#C9A96E]" />
                  بخش «آزمایشگاه فیت و برش شلوار» (Fit Lab)
                </h2>
                <p className="text-xs text-[#B8B2A6] mt-1">
                  تمام برش‌ها (شامل راسته، مام فیت مردانه، بگ، پارچه‌ای، کارگو)، اندازه‌های دقیق فاق/ران/دمپا و نقشه الگو را مدیریت کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const list: FitProfileConfig[] = [
                    ...(settingsForm.siteTexts?.fitProfiles || []),
                    {
                      id: `fit-${Date.now().toString(36)}`,
                      label: 'فیت جدید',
                      code: 'BJ-NEW FIT',
                      rise: '۲۹ سانتی‌متر (فاق استاندارد)',
                      thigh: '۳۱ سانتی‌متر (عرض ران سایز ۳۲)',
                      hem: '۱۹ سانتی‌متر (دور دمپا ۳۸)',
                      weight: '۱۳ اونس دنیم',
                      feel: 'توضیح درباره ایستایی و حس تن‌خور این برش.',
                      pairing: 'کتانی مینیمال یا بوت چرمی',
                      targetSlug: categories[0]?.slug || 'jeans',
                      legTopWidth: 30,
                      legBottomWidth: 21,
                    },
                  ];
                  updateSiteText('fitProfiles', list);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#23232A] hover:bg-[#2E2E36] text-xs text-[#C9A96E] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                افزودن برش جدید به Fit Lab
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">برچسب انگلیسی Fit Lab</label>
                <input
                  dir="ltr"
                  value={settingsForm.siteTexts?.fitLabEyebrow || ''}
                  onChange={(e) => updateSiteText('fitLabEyebrow', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر اصلی بخش</label>
                <input
                  value={settingsForm.siteTexts?.fitLabTitle || ''}
                  onChange={(e) => updateSiteText('fitLabTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
            </div>

            <div className="space-y-4">
              {(settingsForm.siteTexts?.fitProfiles || []).map((fit, idx) => (
                <div
                  key={`${fit.id}-${idx}`}
                  className="rounded-xl bg-[#111113] border border-[#F3EFE6]/10 p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F3EFE6]/8">
                    <span className="font-bold text-[#C9A96E]">
                      {fit.label || `فیت ${toPersianDigits(idx + 1)}`} ({fit.code})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = (settingsForm.siteTexts?.fitProfiles || []).filter(
                          (_, i) => i !== idx,
                        );
                        updateSiteText('fitProfiles', updated);
                      }}
                      className="text-red-400 hover:text-red-300 text-[11px] cursor-pointer"
                    >
                      حذف این فیت
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">عنوان تب فیت</label>
                      <input
                        value={fit.label}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, label: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">کد الگو (انگلیسی)</label>
                      <input
                        dir="ltr"
                        value={fit.code}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, code: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">وزن/جنس پارچه</label>
                      <input
                        value={fit.weight}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, weight: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">دسته‌بندی مقصد دکمه</label>
                      <select
                        value={fit.targetSlug}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, targetSlug: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      >
                        {categories.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.nameFa}
                          </option>
                        ))}
                        <option value="all">همه محصولات</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">ارتفاع فاق جلو</label>
                      <input
                        value={fit.rise}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, rise: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">عرض ران (سایز ۳۲)</label>
                      <input
                        value={fit.thigh}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, thigh: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">عرض دمپا</label>
                      <input
                        value={fit.hem}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, hem: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">ست پیشنهادی کفش</label>
                      <input
                        value={fit.pairing}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, pairing: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">توضیح تن‌خور و فرم</label>
                      <input
                        value={fit.feel}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, feel: e.target.value };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">
                        عرض بالای پاچه در نقشه ({fit.legTopWidth})
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={44}
                        dir="ltr"
                        value={fit.legTopWidth}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, legTopWidth: Number(e.target.value || 28) };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#B8B2A6] mb-1">
                        عرض دمپا در نقشه ({fit.legBottomWidth})
                      </label>
                      <input
                        type="number"
                        min={16}
                        max={42}
                        dir="ltr"
                        value={fit.legBottomWidth}
                        onChange={(e) => {
                          const updated = [...(settingsForm.siteTexts?.fitProfiles || [])];
                          updated[idx] = { ...fit, legBottomWidth: Number(e.target.value || 22) };
                          updateSiteText('fitProfiles', updated);
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION C: CRAFT PILLARS & PANTS SIZE GUIDE TABLE EDITOR */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Craft Pillars */}
            <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#F3EFE6]">ستون‌های معرفی بلک جین (پایین صفحه)</h2>
                <button
                  type="button"
                  onClick={() => {
                    const list: CraftPillarConfig[] = [
                      ...(settingsForm.siteTexts?.craftPillars || []),
                      {
                        index: `۰${(settingsForm.siteTexts?.craftPillars?.length || 0) + 1}.`,
                        title: 'مزیت جدید',
                        body: 'توضیح درباره کیفیت و خدمات بلک جین.',
                      },
                    ];
                    updateSiteText('craftPillars', list);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#23232A] text-xs text-[#C9A96E] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  افزودن ستون
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] text-[#B8B2A6] mb-1">برچسب انگلیسی بخش</label>
                  <input
                    dir="ltr"
                    value={settingsForm.siteTexts?.whyEyebrow || ''}
                    onChange={(e) => updateSiteText('whyEyebrow', e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر اصلی بخش</label>
                  <input
                    value={settingsForm.siteTexts?.whyTitle || ''}
                    onChange={(e) => updateSiteText('whyTitle', e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {(settingsForm.siteTexts?.craftPillars || []).map((pillar, idx) => (
                  <div
                    key={`${pillar.index}-${idx}`}
                    className="p-3.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/10 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          value={pillar.index}
                          onChange={(e) => {
                            const updated = [...(settingsForm.siteTexts?.craftPillars || [])];
                            updated[idx] = { ...pillar, index: e.target.value };
                            updateSiteText('craftPillars', updated);
                          }}
                          className="w-14 px-2 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#C9A96E] text-center"
                        />
                        <input
                          value={pillar.title}
                          onChange={(e) => {
                            const updated = [...(settingsForm.siteTexts?.craftPillars || [])];
                            updated[idx] = { ...pillar, title: e.target.value };
                            updateSiteText('craftPillars', updated);
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (settingsForm.siteTexts?.craftPillars || []).filter(
                            (_, i) => i !== idx,
                          );
                          updateSiteText('craftPillars', updated);
                        }}
                        className="text-red-400 hover:text-red-300 text-[11px] cursor-pointer"
                      >
                        حذف
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={pillar.body}
                      onChange={(e) => {
                        const updated = [...(settingsForm.siteTexts?.craftPillars || [])];
                        updated[idx] = { ...pillar, body: e.target.value };
                        updateSiteText('craftPillars', updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#C8C2B6]"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Pants Size Guide Table Editor */}
            <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#F3EFE6]">جدول راهنمای سایز شلوار مردانه</h2>
                <button
                  type="button"
                  onClick={() => {
                    const rows: PantsSizeRow[] = [
                      ...(settingsForm.siteTexts?.pantsSizeRows || []),
                      { size: '40', waist: '۱۰۲', hip: '۱۲۰', length: '۱۰۸' },
                    ];
                    updateSiteText('pantsSizeRows', rows);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#23232A] text-xs text-[#C9A96E] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  افزودن ردیف سایز
                </button>
              </div>
              <p className="text-xs text-[#B8B2A6]">
                این جدول در صفحه جزئیات تمام شلوارها هنگام کلیک روی «راهنمای سایز شلوار» به مشتری نمایش داده می‌شود (سانتی‌متر).
              </p>

              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-12 gap-2 text-[11px] text-[#8E897E] px-2">
                  <span className="col-span-3">سایز کمر</span>
                  <span className="col-span-3">دور کمر (cm)</span>
                  <span className="col-span-3">دور باسن (cm)</span>
                  <span className="col-span-2">قد (cm)</span>
                  <span className="col-span-1" />
                </div>
                {(settingsForm.siteTexts?.pantsSizeRows || []).map((row, idx) => (
                  <div key={`${row.size}-${idx}`} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      value={row.size}
                      onChange={(e) => {
                        const updated = [...(settingsForm.siteTexts?.pantsSizeRows || [])];
                        updated[idx] = { ...row, size: e.target.value };
                        updateSiteText('pantsSizeRows', updated);
                      }}
                      className="col-span-3 px-2.5 py-1.5 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6] font-numeric"
                    />
                    <input
                      value={row.waist}
                      onChange={(e) => {
                        const updated = [...(settingsForm.siteTexts?.pantsSizeRows || [])];
                        updated[idx] = { ...row, waist: e.target.value };
                        updateSiteText('pantsSizeRows', updated);
                      }}
                      className="col-span-3 px-2.5 py-1.5 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                    <input
                      value={row.hip}
                      onChange={(e) => {
                        const updated = [...(settingsForm.siteTexts?.pantsSizeRows || [])];
                        updated[idx] = { ...row, hip: e.target.value };
                        updateSiteText('pantsSizeRows', updated);
                      }}
                      className="col-span-3 px-2.5 py-1.5 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                    <input
                      value={row.length}
                      onChange={(e) => {
                        const updated = [...(settingsForm.siteTexts?.pantsSizeRows || [])];
                        updated[idx] = { ...row, length: e.target.value };
                        updateSiteText('pantsSizeRows', updated);
                      }}
                      className="col-span-2 px-2.5 py-1.5 rounded bg-[#111113] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const updated = (settingsForm.siteTexts?.pantsSizeRows || []).filter(
                          (_, i) => i !== idx,
                        );
                        updateSiteText('pantsSizeRows', updated);
                      }}
                      aria-label="حذف سایز"
                      className="col-span-1 text-red-400 hover:text-red-300 flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#18181C] border border-[#C9A96E]/35 p-4">
            <button
              type="button"
              onClick={() => {
                setSettingsForm((prev) => ({
                  ...prev,
                  siteTexts: buildSafeSiteTexts(DEFAULT_SITE_TEXTS),
                }));
                showToast('مقادیر پیش‌فرض استاندارد بلک جین در فرم بارگذاری شد؛ برای ثبت نهایی دکمه ذخیره را بزنید.');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#23232A] hover:bg-[#2E2E36] text-xs text-[#C8C2B6] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#C9A96E]" />
              بازگردانی برش‌ها و جدول سایز به پیش‌فرض
            </button>

            <button
              type="button"
              disabled={savingSettings}
              onClick={() => void persistHomepageLayout()}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingSettings
                ? 'در حال ذخیره...'
                : 'ذخیره کامل تغییرات صفحه نخست، Fit Lab و جدول سایز'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: STORE SETTINGS & POLICIES */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-6"
        >
          <h2 className="text-lg font-bold text-[#F3EFE6]">
            تنظیمات کامل فروشگاه، اطلاعات تماس و سیاست‌ها
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">نام فروشگاه</label>
              <input
                value={settingsForm.storeName}
                onChange={(e) => setSettingsForm({ ...settingsForm, storeName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">شعار فروشگاه (نمایش در بالای بنر)</label>
              <input
                value={settingsForm.storeTagline}
                onChange={(e) => setSettingsForm({ ...settingsForm, storeTagline: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">شماره تلفن اصلی</label>
              <input
                value={settingsForm.phone}
                onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">لینک یا شماره واتساپ</label>
              <input
                dir="ltr"
                value={settingsForm.whatsapp}
                onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">شهر</label>
              <input
                value={settingsForm.city}
                onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">ساعات کاری</label>
              <input
                value={settingsForm.workingHours}
                onChange={(e) => setSettingsForm({ ...settingsForm, workingHours: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">لینک لوگو (یا آپلود)</label>
              <div className="flex gap-2">
                <input
                  dir="ltr"
                  value={settingsForm.logoUrl}
                  onChange={(e) => setSettingsForm({ ...settingsForm, logoUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] text-left"
                />
                <label className="px-3 py-2 rounded-lg bg-[#23232A] text-xs text-[#C9A96E] cursor-pointer whitespace-nowrap">
                  آپلود
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await uploadAssetFile(f, 'image');
                      setSettingsForm({ ...settingsForm, logoUrl: url });
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">لینک اینستاگرام</label>
              <input
                dir="ltr"
                value={settingsForm.instagramUrl}
                onChange={(e) => setSettingsForm({ ...settingsForm, instagramUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">لینک تلگرام</label>
              <input
                dir="ltr"
                value={settingsForm.telegramUrl}
                onChange={(e) => setSettingsForm({ ...settingsForm, telegramUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">نشانی فروشگاه فیزیکی</label>
              <input
                value={settingsForm.address}
                onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">درباره فروشگاه</label>
              <textarea
                rows={3}
                value={settingsForm.aboutText}
                onChange={(e) => setSettingsForm({ ...settingsForm, aboutText: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">اطلاعات پشتیبانی مشتریان</label>
              <textarea
                rows={3}
                value={settingsForm.supportInfo}
                onChange={(e) => setSettingsForm({ ...settingsForm, supportInfo: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">سیاست‌های ارسال</label>
              <textarea
                rows={3}
                value={settingsForm.shippingPolicy}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, shippingPolicy: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8C2B6] mb-1">سیاست‌های بازگشت کالا</label>
              <textarea
                rows={3}
                value={settingsForm.returnPolicy}
                onChange={(e) => setSettingsForm({ ...settingsForm, returnPolicy: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6]"
              />
            </div>
          </div>

          {/* All Storefront Section Texts & Trust Strip Editor */}
          <div className="p-4 rounded-xl bg-[#111113] border border-[#F3EFE6]/10 space-y-4">
            <h3 className="text-xs font-semibold text-[#C9A96E]">
              ویرایش تمامی نوشته‌ها و تیترهای بخش‌های سایت (صفحه اصلی، لوک‌بوک، کاتالوگ، فوتر)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">زیرتیتر بالای لوک‌بوک</label>
                <input
                  value={settingsForm.siteTexts?.lookbookEyebrow || ''}
                  onChange={(e) => updateSiteText('lookbookEyebrow', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر اصلی بخش لوک‌بوک</label>
                <input
                  value={settingsForm.siteTexts?.lookbookTitle || ''}
                  onChange={(e) => updateSiteText('lookbookTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">متن لینک مشاهده کلکسیون لوک‌بوک</label>
                <input
                  value={settingsForm.siteTexts?.lookbookCta || ''}
                  onChange={(e) => updateSiteText('lookbookCta', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">برچسب قطعه شاخص لوک‌بوک</label>
                <input
                  value={settingsForm.siteTexts?.lookbookHighlightLabel || ''}
                  onChange={(e) => updateSiteText('lookbookHighlightLabel', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">متن دکمه کارت شاخص لوک‌بوک</label>
                <input
                  value={settingsForm.siteTexts?.lookbookHighlightCta || ''}
                  onChange={(e) => updateSiteText('lookbookHighlightCta', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">متن دکمه دوم بنر اصلی</label>
                <input
                  value={settingsForm.siteTexts?.heroSecondaryCta || ''}
                  onChange={(e) => updateSiteText('heroSecondaryCta', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">زیرتیتر بخش کاتالوگ</label>
                <input
                  value={settingsForm.siteTexts?.catalogEyebrow || ''}
                  onChange={(e) => updateSiteText('catalogEyebrow', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر اصلی بخش کاتالوگ</label>
                <input
                  value={settingsForm.siteTexts?.catalogTitle || ''}
                  onChange={(e) => updateSiteText('catalogTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">زیرتیتر صفحه درباره ما</label>
                <input
                  value={settingsForm.siteTexts?.aboutEyebrow || ''}
                  onChange={(e) => updateSiteText('aboutEyebrow', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">عنوان کارت ویژگی ۱ (زیر بنر)</label>
                <input
                  value={settingsForm.siteTexts?.feature1Title || ''}
                  onChange={(e) => updateSiteText('feature1Title', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">توضیح کارت ویژگی ۱</label>
                <input
                  value={settingsForm.siteTexts?.feature1Desc || ''}
                  onChange={(e) => updateSiteText('feature1Desc', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">عنوان کارت ویژگی ۲ (زیر بنر)</label>
                <input
                  value={settingsForm.siteTexts?.feature2Title || ''}
                  onChange={(e) => updateSiteText('feature2Title', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">توضیح کارت ویژگی ۲</label>
                <input
                  value={settingsForm.siteTexts?.feature2Desc || ''}
                  onChange={(e) => updateSiteText('feature2Desc', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">عنوان کارت ویژگی ۳ (زیر بنر)</label>
                <input
                  value={settingsForm.siteTexts?.feature3Title || ''}
                  onChange={(e) => updateSiteText('feature3Title', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">توضیح کارت ویژگی ۳</label>
                <input
                  value={settingsForm.siteTexts?.feature3Desc || ''}
                  onChange={(e) => updateSiteText('feature3Desc', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">متن لینک پشتیبانی نوار بالا</label>
                <input
                  value={settingsForm.siteTexts?.headerSupportCta || ''}
                  onChange={(e) => updateSiteText('headerSupportCta', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">برچسب پرداخت در صفحه محصول</label>
                <input
                  value={settingsForm.siteTexts?.productPaymentBadge || ''}
                  onChange={(e) => updateSiteText('productPaymentBadge', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">عنوان راهنمای سایز صفحه محصول</label>
                <input
                  value={settingsForm.siteTexts?.productSizeGuideLabel || ''}
                  onChange={(e) => updateSiteText('productSizeGuideLabel', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">متن دکمه افزودن به سبد خرید</label>
                <input
                  value={settingsForm.siteTexts?.productAddToCartLabel || ''}
                  onChange={(e) => updateSiteText('productAddToCartLabel', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر مشخصات فنی در صفحه محصول</label>
                <input
                  value={settingsForm.siteTexts?.productSpecsHeading || ''}
                  onChange={(e) => updateSiteText('productSpecsHeading', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">زیرتیتر محصولات مرتبط</label>
                <input
                  value={settingsForm.siteTexts?.productRelatedEyebrow || ''}
                  onChange={(e) => updateSiteText('productRelatedEyebrow', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر بخش ست پیشنهادی صفحه محصول</label>
                <input
                  value={settingsForm.siteTexts?.productRelatedTitle || ''}
                  onChange={(e) => updateSiteText('productRelatedTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">زیرتیتر صفحه پیگیری سفارش</label>
                <input
                  value={settingsForm.siteTexts?.trackingEyebrow || ''}
                  onChange={(e) => updateSiteText('trackingEyebrow', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر صفحه پیگیری سفارش</label>
                <input
                  value={settingsForm.siteTexts?.trackingTitle || ''}
                  onChange={(e) => updateSiteText('trackingTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر ستون تماس فوتر</label>
                <input
                  value={settingsForm.siteTexts?.footerContactTitle || ''}
                  onChange={(e) => updateSiteText('footerContactTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر ستون قوانین فوتر</label>
                <input
                  value={settingsForm.siteTexts?.footerPoliciesTitle || ''}
                  onChange={(e) => updateSiteText('footerPoliciesTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تیتر ستون دسترسی سریع فوتر</label>
                <input
                  value={settingsForm.siteTexts?.footerQuickLinksTitle || ''}
                  onChange={(e) => updateSiteText('footerQuickLinksTitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-[11px] text-[#B8B2A6] mb-1">متن پایین فوتر سایت</label>
                <input
                  value={settingsForm.siteTexts?.footerCopyrightNote || ''}
                  onChange={(e) => updateSiteText('footerCopyrightNote', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
            </div>
          </div>

          {/* eNAMAD Trust Seal Configuration */}
          <div className="p-4 rounded-xl bg-[#111113] border border-[#C9A96E]/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xs font-semibold text-[#C9A96E] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                تنظیمات نماد اعتماد الکترونیکی (اینماد — نمایش در فوتر سایت)
              </h3>
              <label className="flex items-center gap-2 text-xs text-[#F3EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.siteTexts?.enamad?.enabled !== false}
                  onChange={(e) => updateEnamad({ enabled: e.target.checked })}
                  className="accent-[#C9A96E]"
                />
                نمایش برچسب اینماد در فوتر
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">عنوان برچسب</label>
                <input
                  value={settingsForm.siteTexts?.enamad?.title || ''}
                  onChange={(e) => updateEnamad({ title: e.target.value })}
                  placeholder="eNAMAD.ir"
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">توضیح زیر ستاره‌ها</label>
                <input
                  value={settingsForm.siteTexts?.enamad?.subtitle || ''}
                  onChange={(e) => updateEnamad({ subtitle: e.target.value })}
                  placeholder="جهت اطمینان کلیک نمایید"
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">تعداد ستاره اینماد</label>
                <select
                  value={settingsForm.siteTexts?.enamad?.stars ?? 1}
                  onChange={(e) => updateEnamad({ stars: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                >
                  {[1, 2, 3, 4, 5].map((s) => (
                    <option key={s} value={s}>
                      {toPersianDigits(s)} ستاره
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">
                  شناسه اینماد (id) — اختیاری
                </label>
                <input
                  dir="ltr"
                  value={settingsForm.siteTexts?.enamad?.enamadId || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const curCode = settingsForm.siteTexts?.enamad?.enamadCode || '';
                    updateEnamad({
                      enamadId: nextId,
                      ...(nextId.trim() && curCode.trim()
                        ? {
                            verifyUrl: `https://trustseal.enamad.ir/?id=${encodeURIComponent(nextId.trim())}&Code=${encodeURIComponent(curCode.trim())}`,
                            imageUrl: `https://trustseal.enamad.ir/logo.aspx?id=${encodeURIComponent(nextId.trim())}&Code=${encodeURIComponent(curCode.trim())}`,
                          }
                        : {}),
                    });
                  }}
                  placeholder="مثلاً: 123456"
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left font-numeric"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">
                  کد تایید (Code) — اختیاری
                </label>
                <input
                  dir="ltr"
                  value={settingsForm.siteTexts?.enamad?.enamadCode || ''}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    const curId = settingsForm.siteTexts?.enamad?.enamadId || '';
                    updateEnamad({
                      enamadCode: nextCode,
                      ...(curId.trim() && nextCode.trim()
                        ? {
                            verifyUrl: `https://trustseal.enamad.ir/?id=${encodeURIComponent(curId.trim())}&Code=${encodeURIComponent(nextCode.trim())}`,
                            imageUrl: `https://trustseal.enamad.ir/logo.aspx?id=${encodeURIComponent(curId.trim())}&Code=${encodeURIComponent(nextCode.trim())}`,
                          }
                        : {}),
                    });
                  }}
                  placeholder="مثلاً: AbCdEfGhIjKl"
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left font-numeric"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">
                  لینک صفحه استعلام اینماد
                </label>
                <input
                  dir="ltr"
                  value={settingsForm.siteTexts?.enamad?.verifyUrl || ''}
                  onChange={(e) => updateEnamad({ verifyUrl: e.target.value })}
                  placeholder="https://trustseal.enamad.ir/?id=...&Code=..."
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-[#B8B2A6] mb-1">
                  آدرس تصویر لوگو یا آپلود تصویر اختصاصی
                </label>
                <div className="flex gap-2">
                  <input
                    dir="ltr"
                    value={settingsForm.siteTexts?.enamad?.imageUrl || ''}
                    onChange={(e) => updateEnamad({ imageUrl: e.target.value })}
                    placeholder="https://trustseal.enamad.ir/logo.aspx?id=...&Code=..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6] text-left"
                  />
                  <label className="px-3 py-2 rounded-lg bg-[#23232A] hover:bg-[#2E2E36] text-xs text-[#C9A96E] cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    آپلود لوگو
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadAssetFile(f, 'image');
                        updateEnamad({ imageUrl: url });
                        showToast('تصویر لوگو بارگذاری شد؛ دکمه ذخیره را بزنید.');
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#B8B2A6] mb-1">
                  استخراج از کد HTML پنل اینماد (جای‌گذاری کنید)
                </label>
                <input
                  dir="ltr"
                  defaultValue=""
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (pasted) {
                      e.preventDefault();
                      applyEnamadSnippet(pasted);
                    }
                  }}
                  onChange={(e) => {
                    if (e.target.value.includes('enamad.ir')) {
                      applyEnamadSnippet(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  placeholder="<a href='https://trustseal.enamad.ir/...'>"
                  className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-[#C9A96E] text-left"
                />
              </div>
            </div>
          </div>

          {/* Payment Configuration */}
          <div className="p-4 rounded-xl bg-[#111113] border border-[#F3EFE6]/10 space-y-3">
            <h3 className="text-xs font-semibold text-[#C9A96E]">تنظیمات روش‌های پرداخت</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[#F3EFE6]">
                  <input
                    type="checkbox"
                    checked={settingsForm.paymentMethods.cod.enabled}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        paymentMethods: {
                          ...settingsForm.paymentMethods,
                          cod: { ...settingsForm.paymentMethods.cod, enabled: e.target.checked },
                        },
                      })
                    }
                    className="accent-[#C9A96E]"
                  />
                  فعال‌سازی پرداخت در محل (COD)
                </label>
                <input
                  value={settingsForm.paymentMethods.cod.title}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      paymentMethods: {
                        ...settingsForm.paymentMethods,
                        cod: { ...settingsForm.paymentMethods.cod, title: e.target.value },
                      },
                    })
                  }
                  placeholder="عنوان پرداخت در محل"
                  className="w-full px-3 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
                <input
                  value={settingsForm.paymentMethods.cod.description}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      paymentMethods: {
                        ...settingsForm.paymentMethods,
                        cod: { ...settingsForm.paymentMethods.cod, description: e.target.value },
                      },
                    })
                  }
                  placeholder="توضیح پرداخت در محل"
                  className="w-full px-3 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[#F3EFE6]">
                  <input
                    type="checkbox"
                    checked={settingsForm.paymentMethods.bank_transfer.enabled}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        paymentMethods: {
                          ...settingsForm.paymentMethods,
                          bank_transfer: {
                            ...settingsForm.paymentMethods.bank_transfer,
                            enabled: e.target.checked,
                          },
                        },
                      })
                    }
                    className="accent-[#C9A96E]"
                  />
                  فعال‌سازی انتقال بانکی / کارت به کارت
                </label>
                <input
                  value={settingsForm.paymentMethods.bank_transfer.title}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      paymentMethods: {
                        ...settingsForm.paymentMethods,
                        bank_transfer: {
                          ...settingsForm.paymentMethods.bank_transfer,
                          title: e.target.value,
                        },
                      },
                    })
                  }
                  placeholder="عنوان کارت به کارت"
                  className="w-full px-3 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
                <input
                  value={settingsForm.paymentMethods.bank_transfer.description}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      paymentMethods: {
                        ...settingsForm.paymentMethods,
                        bank_transfer: {
                          ...settingsForm.paymentMethods.bank_transfer,
                          description: e.target.value,
                        },
                      },
                    })
                  }
                  placeholder="توضیح کارت به کارت"
                  className="w-full px-3 py-1.5 rounded bg-[#18181C] border border-[#F3EFE6]/12 text-[#F3EFE6]"
                />
              </div>
            </div>
            <input
              value={settingsForm.paymentMethods.bank_transfer.bankDetails || ''}
              onChange={(e) =>
                setSettingsForm({
                  ...settingsForm,
                  paymentMethods: {
                    ...settingsForm.paymentMethods,
                    bank_transfer: {
                      ...settingsForm.paymentMethods.bank_transfer,
                      bankDetails: e.target.value,
                    },
                  },
                })
              }
              placeholder="شماره کارت / شبا جهت نمایش به مشتری هنگام انتخاب انتقال بانکی"
              className="w-full px-3 py-2 rounded-lg bg-[#18181C] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6]"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingSettings ? 'در حال ذخیره...' : 'ذخیره تمامی تنظیمات فروشگاه'}
          </button>
        </form>
      )}

      {/* Receipt Image Lightbox */}
      {enlargedReceiptUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEnlargedReceiptUrl(null)}
        >
          <div
            className="relative max-w-xl w-full rounded-xl bg-[#18181C] border border-[#F3EFE6]/15 p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#F3EFE6]">تصویر فیش واریزی مشتری</span>
              <button
                type="button"
                onClick={() => setEnlargedReceiptUrl(null)}
                className="p-1.5 rounded-lg bg-[#23232A] text-[#F3EFE6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={enlargedReceiptUrl}
              alt="فیش واریزی"
              className="w-full max-h-[75vh] object-contain rounded-lg bg-[#111113]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
