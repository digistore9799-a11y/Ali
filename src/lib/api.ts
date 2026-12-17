import {
  DEFAULT_CATEGORIES,
  DEFAULT_DEMO_PRODUCTS,
  DEFAULT_SITE_TEXTS,
  DEFAULT_STORE_SETTINGS,
} from '../data/defaultSeed.ts';
import type {
  Category,
  Coupon,
  CustomerSummary,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  SiteTexts,
  StoreSettings,
} from '../types/store.ts';
import { resolveAssetUrl } from './persian.ts';
import { isSupabaseConfigured, supabase } from './supabase.ts';

// Keep non-Supabase admin Bearer token in memory only (never localStorage)
let memoryAdminToken: string | null = null;
let memoryAdminEmail: string | null = null;

export function getAdminSessionInfo() {
  return {
    token: memoryAdminToken,
    email: memoryAdminEmail,
    mode: isSupabaseConfigured ? ('supabase' as const) : ('express' as const),
  };
}

export function clearAdminSession() {
  memoryAdminToken = null;
  memoryAdminEmail = null;
  if (supabase) {
    void supabase.auth.signOut();
  }
}

function authHeaders(): HeadersInit {
  return memoryAdminToken ? { Authorization: `Bearer ${memoryAdminToken}` } : {};
}

// --- Storefront Reads ---

export async function fetchStoreBundle(): Promise<{
  storeSettings: StoreSettings;
  categories: Category[];
  products: Product[];
}> {
  if (supabase) {
    const [settingsRes, catRes, prodRes] = await Promise.all([
      supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('products').select('*').order('created_at', { ascending: false }),
    ]);

    const queryError = settingsRes.error || catRes.error || prodRes.error;
    if (queryError) {
      throw new Error(`خطا در دریافت اطلاعات فروشگاه از پایگاه داده: ${queryError.message}`);
    }

    const s = settingsRes.data;
    const rawSiteTexts = {
      ...DEFAULT_SITE_TEXTS,
      ...((s?.site_texts as Partial<SiteTexts>) || {}),
    };
    if (/soha|سُها|سها/i.test(rawSiteTexts.lookbookEyebrow || '')) {
      rawSiteTexts.lookbookEyebrow = DEFAULT_SITE_TEXTS.lookbookEyebrow;
    }
    const storeSettings: StoreSettings = s
      ? {
          storeName: s.store_name,
          storeTagline: s.store_tagline,
          logoUrl: resolveAssetUrl(s.logo_url || ''),
          phone: s.phone,
          whatsapp: s.whatsapp,
          address: s.address,
          city: s.city,
          workingHours: s.working_hours,
          instagramUrl: s.instagram_url,
          telegramUrl: s.telegram_url,
          aboutText: s.about_text,
          shippingPolicy: s.shipping_policy,
          returnPolicy: s.return_policy,
          supportInfo: s.support_info,
          heroBanners: ((Array.isArray(s.hero_banners)
            ? s.hero_banners
            : DEFAULT_STORE_SETTINGS.heroBanners) as StoreSettings['heroBanners']
          ).map((b) => ({
            ...b,
            imageUrl: resolveAssetUrl(b.imageUrl),
          })),
          paymentMethods: s.payment_methods || DEFAULT_STORE_SETTINGS.paymentMethods,
          siteTexts: {
            ...rawSiteTexts,
            silhouetteCards: (rawSiteTexts.silhouetteCards || []).map((c) => ({
              ...c,
              image: resolveAssetUrl(c.image),
            })),
          },
        }
      : {
          ...DEFAULT_STORE_SETTINGS,
          heroBanners: DEFAULT_STORE_SETTINGS.heroBanners.map((b) => ({
            ...b,
            imageUrl: resolveAssetUrl(b.imageUrl),
          })),
        };

    // A successfully empty live database is a valid state; never replace it with demo records.
    const categories: Category[] = (catRes.data || []).map((c) => ({
      slug: c.slug,
      nameFa: c.name_fa,
      descriptionFa: c.description_fa,
      sortOrder: c.sort_order,
    }));

    const products: Product[] = (prodRes.data || []).map(mapSupabaseProduct);

    return { storeSettings, categories, products };
  }

  const res = await fetch('/api/store');
  if (!res.ok) throw new Error('خطا در دریافت اطلاعات فروشگاه');
  const expressBundle = (await res.json()) as {
    storeSettings: StoreSettings;
    categories: Category[];
    products: Product[];
  };
  return {
    ...expressBundle,
    storeSettings: {
      ...expressBundle.storeSettings,
      logoUrl: resolveAssetUrl(expressBundle.storeSettings.logoUrl),
      heroBanners: (expressBundle.storeSettings.heroBanners || []).map((b) => ({
        ...b,
        imageUrl: resolveAssetUrl(b.imageUrl),
      })),
      siteTexts: expressBundle.storeSettings.siteTexts
        ? {
            ...expressBundle.storeSettings.siteTexts,
            silhouetteCards: (expressBundle.storeSettings.siteTexts.silhouetteCards || []).map(
              (c) => ({ ...c, image: resolveAssetUrl(c.image) }),
            ),
          }
        : undefined,
    },
    products: expressBundle.products.map((p) => ({
      ...p,
      images: (p.images || []).map((img) => resolveAssetUrl(img)),
      modelGlbUrl: resolveAssetUrl(p.modelGlbUrl),
    })),
  };
}

function mapSupabaseProduct(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    slug: String(row.slug),
    nameFa: String(row.name_fa),
    descriptionFa: String(row.description_fa || ''),
    categorySlug: String(row.category_slug || 'other'),
    archetype: (row.archetype as Product['archetype']) || undefined,
    priceToman: Number(row.price_toman || 0),
    discountPriceToman:
      row.discount_price_toman !== null && row.discount_price_toman !== undefined
        ? Number(row.discount_price_toman)
        : null,
    fabricInfo: String(row.fabric_info || ''),
    specifications: Array.isArray(row.specifications) ? row.specifications : [],
    colors: Array.isArray(row.colors) ? row.colors : [],
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    stockQuantity: Number(row.stock_quantity || 0),
    images: Array.isArray(row.images) ? row.images.map((img) => resolveAssetUrl(String(img))) : [],
    modelGlbUrl: resolveAssetUrl(String(row.model_glb_url || '')),
    triposrStatus: (row.triposr_status as Product['triposrStatus']) || 'none',
    triposrViews: (row.triposr_views as Product['triposrViews']) || {},
    isDemo: Boolean(row.is_demo),
    isFeatured: row.is_featured !== false,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapSupabaseOrder(row: Record<string, unknown>, includeReceipt = true): Order {
  return {
    id: String(row.id),
    orderCode: String(row.order_code),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    city: String(row.city || ''),
    deliveryAddress: String(row.delivery_address),
    postalCode: String(row.postal_code || ''),
    trackingPostalCode: row.tracking_postal_code ? String(row.tracking_postal_code) : '',
    paymentMethod: row.payment_method as PaymentMethod,
    paymentNote: String(row.payment_note || ''),
    receiptImageUrl: includeReceipt && row.receipt_image_url ? String(row.receipt_image_url) : undefined,
    discountCode: row.discount_code ? String(row.discount_code) : undefined,
    discountAmountToman: row.discount_amount_toman ? Number(row.discount_amount_toman) : 0,
    status: row.status as OrderStatus,
    items: Array.isArray(row.items) ? row.items : [],
    totalToman: Number(row.total_toman || 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}


async function mapSupabaseAdminOrder(row: Record<string, unknown>): Promise<Order> {
  const order = mapSupabaseOrder(row, false);
  const receiptPath = row.receipt_image_url ? String(row.receipt_image_url) : '';
  if (supabase && receiptPath) {
    const { data, error } = await supabase.storage
      .from('payment-receipts')
      .createSignedUrl(receiptPath, 60 * 60);
    if (error) throw new Error(error.message);
    order.receiptImageUrl = data.signedUrl;
  }
  return order;
}

// --- Customer Checkout & Order Tracking ---

export async function uploadReceiptImage(file: File): Promise<string> {
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const contentType = file.type || 'image/jpeg';
  if (!allowedTypes.has(contentType)) {
    throw new Error('فرمت فیش پرداخت باید JPG، PNG یا WebP باشد.');
  }
  if (file.size <= 0 || file.size > 2 * 1024 * 1024) {
    throw new Error('حجم تصویر فیش باید کمتر از ۲ مگابایت باشد.');
  }

  if (supabase) {
    const form = new FormData();
    form.append('file', file);
    const { data, error } = await supabase.functions.invoke('upload-receipt', {
      body: form,
    });
    if (error) throw new Error('خطا در آپلود فیش پرداخت. لطفاً کمی بعد دوباره تلاش کنید.');
    if (!data?.path || typeof data.path !== 'string' || !data.path.startsWith('receipts/')) {
      throw new Error('پاسخ نامعتبر از سرویس آپلود دریافت شد.');
    }
    return data.path;
  }

  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/upload/receipt', {
    method: 'POST',
    body: form,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در آپلود تصویر فیش');
  return json.url as string;
}

export async function validateCouponCode(
  code: string,
  subtotalToman: number,
): Promise<{ code: string; percent: number; discountAmountToman: number }> {
  if (supabase) {
    const { data, error } = await supabase
      .from('coupons')
      .select('*')
      .eq('code', code.trim().toUpperCase())
      .eq('active', true)
      .maybeSingle();
    if (error || !data) throw new Error('کد تخفیف نامعتبر یا منقضی شده است.');
    if (subtotalToman < Number(data.min_order_toman || 0)) {
      throw new Error(
        `حداقل مبلغ سبد برای استفاده از این کد ${Number(data.min_order_toman).toLocaleString('fa-IR')} تومان است.`,
      );
    }
    const percent = Number(data.percent || 0);
    return {
      code: String(data.code),
      percent,
      discountAmountToman: Math.round((subtotalToman * percent) / 100),
    };
  }

  const res = await fetch('/api/coupons/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, subtotalToman }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'کد تخفیف معتبر نیست');
  return json as { code: string; percent: number; discountAmountToman: number };
}

export async function submitOrder(payload: {
  customerName: string;
  customerPhone: string;
  city: string;
  deliveryAddress: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  paymentNote: string;
  receiptImageUrl?: string;
  discountCode?: string;
  items: Array<{
    productId: string;
    productName: string;
    productImage: string;
    colorName: string;
    colorHex: string;
    size: string;
    quantity: number;
    unitPriceToman: number;
  }>;
}): Promise<Order> {
  if (supabase) {
    const { data, error } = await supabase.rpc('submit_order', {
      p_customer_name: payload.customerName,
      p_customer_phone: payload.customerPhone,
      p_city: payload.city,
      p_delivery_address: payload.deliveryAddress,
      p_postal_code: payload.postalCode,
      p_payment_method: payload.paymentMethod,
      p_payment_note: payload.paymentNote,
      p_items: payload.items,
      p_receipt_image_url: payload.receiptImageUrl || null,
      p_discount_code: payload.discountCode || null,
    });
    if (error) throw new Error(error.message);
    return mapSupabaseOrder(data as Record<string, unknown>, false);
  }

  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در ثبت سفارش');
  return json.order as Order;
}

export async function trackOrder(code: string, phone: string): Promise<Order> {
  if (supabase) {
    const { data, error } = await supabase.rpc('track_order', {
      p_order_code: code,
      p_phone: phone,
    });
    if (error) throw new Error(error.message);
    const first = Array.isArray(data) ? data[0] : data;
    if (!first) throw new Error('سفارشی با این مشخصات یافت نشد.');
    // The public RPC intentionally omits stored contact and payment details.
    // Keep only the phone the customer just supplied so local refresh remains functional.
    return mapSupabaseOrder({ ...(first as Record<string, unknown>), customer_phone: phone }, false);
  }

  const params = new URLSearchParams({ code, phone });
  const res = await fetch(`/api/orders/track?${params.toString()}`);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'سفارش یافت نشد');
  return json.order as Order;
}

export async function fetchOrderHistoryByPhone(phone: string): Promise<Order[]> {
  if (supabase) {
    throw new Error(
      'برای حفظ حریم خصوصی، سوابق آنلاین فقط پس از راه‌اندازی ورود مشتری قابل نمایش است. سفارش‌های همین دستگاه در بخش سوابق محلی قابل مشاهده‌اند.',
    );
  }
  const params = new URLSearchParams({ phone });
  const res = await fetch(`/api/orders/history?${params.toString()}`);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در دریافت سوابق سفارش');
  return json.orders as Order[];
}

// --- Admin Authentication ---

export async function getAdminAuthStatus(): Promise<{
  mode: 'supabase' | 'express';
  envPasscodeSet: boolean;
  claimed: boolean;
  adminEmail: string | null;
  loggedInEmail: string | null;
}> {
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    let isAdmin = false;
    if (data.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();
      isAdmin = profile?.role === 'admin';
    }
    return {
      mode: 'supabase',
      envPasscodeSet: false,
      claimed: true,
      adminEmail: null,
      loggedInEmail: isAdmin ? data.user?.email || null : null,
    };
  }

  const res = await fetch('/api/auth/admin/status');
  const status = (await res.json()) as {
    envPasscodeSet: boolean;
    claimed: boolean;
    adminEmail: string | null;
  };
  let loggedInEmail: string | null = null;
  if (memoryAdminToken) {
    const me = await fetch('/api/auth/admin/me', { headers: authHeaders() });
    if (me.ok) {
      const meJson = (await me.json()) as { email: string };
      loggedInEmail = meJson.email;
    } else {
      memoryAdminToken = null;
      memoryAdminEmail = null;
    }
  }
  return { mode: 'express', ...status, loggedInEmail };
}

export async function claimFirstAdmin(email: string, password: string): Promise<string> {
  const res = await fetch('/api/auth/admin/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در ثبت مدیر');
  memoryAdminToken = json.token as string;
  memoryAdminEmail = json.email as string;
  return json.email as string;
}

export async function loginAdmin(email: string, password: string): Promise<string> {
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) throw new Error(error?.message || 'ورود ناموفق بود');
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profErr) {
      await supabase.auth.signOut();
      throw new Error(`ورود انجام شد، اما بررسی نقش مدیر از دیتابیس ناموفق بود: ${profErr.message}`);
    }
    if (!profile) {
      await supabase.auth.signOut();
      throw new Error('ورود انجام شد، اما پروفایل این حساب در جدول profiles پیدا نشد.');
    }
    if (profile.role !== 'admin') {
      await supabase.auth.signOut();
      throw new Error(`ورود انجام شد، اما نقش ثبت‌شده این حساب «${String(profile.role)}» است، نه admin.`);
    }
    memoryAdminEmail = data.user.email || email;
    return memoryAdminEmail;
  }

  const res = await fetch('/api/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'ورود ناموفق بود');
  memoryAdminToken = json.token as string;
  memoryAdminEmail = json.email as string;
  return json.email as string;
}

// --- Admin Mutations ---

export async function updateStoreSettings(settings: StoreSettings): Promise<StoreSettings> {
  if (supabase) {
    const { error } = await supabase
      .from('store_settings')
      .upsert({
        id: 1,
        store_name: settings.storeName,
        store_tagline: settings.storeTagline,
        logo_url: settings.logoUrl,
        phone: settings.phone,
        whatsapp: settings.whatsapp,
        address: settings.address,
        city: settings.city,
        working_hours: settings.workingHours,
        instagram_url: settings.instagramUrl,
        telegram_url: settings.telegramUrl,
        about_text: settings.aboutText,
        shipping_policy: settings.shippingPolicy,
        return_policy: settings.returnPolicy,
        support_info: settings.supportInfo,
        hero_banners: settings.heroBanners,
        payment_methods: settings.paymentMethods,
        site_texts: settings.siteTexts || DEFAULT_SITE_TEXTS,
        updated_at: new Date().toISOString(),
      });
    if (error) throw new Error(error.message);
    return settings;
  }

  const res = await fetch('/api/admin/store', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(settings),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در ذخیره تنظیمات');
  return json.storeSettings as StoreSettings;
}

export async function saveProduct(
  product: Partial<Product> & { id?: string },
): Promise<Product> {
  if (supabase) {
    const dbRow = {
      slug: product.slug || `product-${Date.now().toString(36)}`,
      name_fa: product.nameFa,
      description_fa: product.descriptionFa || '',
      archetype: product.archetype || null,
      category_slug: product.categorySlug || 'other',
      price_toman: product.priceToman || 0,
      discount_price_toman: product.discountPriceToman ?? null,
      fabric_info: product.fabricInfo || '',
      specifications: product.specifications || [],
      colors: product.colors || [],
      sizes: product.sizes || [],
      stock_quantity: product.stockQuantity ?? 0,
      images: product.images || [],
      model_glb_url: product.modelGlbUrl || '',
      triposr_status: product.triposrStatus || 'none',
      triposr_views: product.triposrViews || {},
      is_demo: Boolean(product.isDemo),
      is_featured: product.isFeatured !== false,
      updated_at: new Date().toISOString(),
    };
    if (product.id) {
      const { data, error } = await supabase
        .from('products')
        .update(dbRow)
        .eq('id', product.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapSupabaseProduct(data as Record<string, unknown>);
    } else {
      const { data, error } = await supabase.from('products').insert(dbRow).select().single();
      if (error) throw new Error(error.message);
      return mapSupabaseProduct(data as Record<string, unknown>);
    }
  }

  const method = product.id ? 'PUT' : 'POST';
  const url = product.id ? `/api/admin/products/${product.id}` : '/api/admin/products';
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(product),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در ذخیره محصول');
  return json.product as Product;
}

export async function deleteProduct(id: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const res = await fetch(`/api/admin/products/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const json = await res.json();
    throw new Error(json.error || 'خطا در حذف محصول');
  }
}

export async function saveCategory(category: Category, isNew: boolean): Promise<Category[]> {
  if (supabase) {
    if (isNew) {
      const { error } = await supabase.from('categories').insert({
        slug: category.slug,
        name_fa: category.nameFa,
        description_fa: category.descriptionFa,
        sort_order: category.sortOrder,
      });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase
        .from('categories')
        .update({
          name_fa: category.nameFa,
          description_fa: category.descriptionFa,
          sort_order: category.sortOrder,
        })
        .eq('slug', category.slug);
      if (error) throw new Error(error.message);
    }
    const { data } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    return (data || []).map((c) => ({
      slug: c.slug,
      nameFa: c.name_fa,
      descriptionFa: c.description_fa,
      sortOrder: c.sort_order,
    }));
  }

  const url = isNew ? '/api/admin/categories' : `/api/admin/categories/${category.slug}`;
  const res = await fetch(url, {
    method: isNew ? 'POST' : 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(category),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در ذخیره دسته‌بندی');
  return json.categories as Category[];
}

export async function deleteCategory(slug: string): Promise<Category[]> {
  if (supabase) {
    const { error } = await supabase.from('categories').delete().eq('slug', slug);
    if (error) throw new Error(error.message);
    const { data } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    return (data || []).map((c) => ({
      slug: c.slug,
      nameFa: c.name_fa,
      descriptionFa: c.description_fa,
      sortOrder: c.sort_order,
    }));
  }
  const res = await fetch(`/api/admin/categories/${slug}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در حذف دسته‌بندی');
  return json.categories as Category[];
}

export async function fetchAdminOrders(): Promise<Order[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return await Promise.all((data || []).map(mapSupabaseAdminOrder));
  }
  const res = await fetch('/api/admin/orders', { headers: authHeaders() });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در دریافت سفارش‌ها');
  return json.orders as Order[];
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  trackingPostalCode?: string,
): Promise<Order> {
  if (supabase) {
    const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
    if (trackingPostalCode !== undefined) patch.tracking_postal_code = trackingPostalCode;
    const { data, error } = await supabase
      .from('orders')
      .update(patch)
      .eq('id', orderId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return await mapSupabaseAdminOrder(data as Record<string, unknown>);
  }
  const res = await fetch(`/api/admin/orders/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ status, trackingPostalCode }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در تغییر وضعیت سفارش');
  return json.order as Order;
}

export async function fetchAdminCoupons(): Promise<Coupon[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map((c) => ({
      id: String(c.id),
      code: String(c.code),
      percent: Number(c.percent),
      minOrderToman: Number(c.min_order_toman || 0),
      active: Boolean(c.active),
      createdAt: String(c.created_at),
    }));
  }
  const res = await fetch('/api/admin/coupons', { headers: authHeaders() });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در دریافت کدهای تخفیف');
  return json.coupons as Coupon[];
}

export async function createAdminCoupon(payload: {
  code: string;
  percent: number;
  minOrderToman: number;
}): Promise<Coupon[]> {
  if (supabase) {
    const { error } = await supabase.from('coupons').insert({
      code: payload.code.trim().toUpperCase(),
      percent: payload.percent,
      min_order_toman: payload.minOrderToman,
      active: true,
    });
    if (error) throw new Error(error.message);
    return await fetchAdminCoupons();
  }
  const res = await fetch('/api/admin/coupons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در ثبت کد تخفیف');
  return json.coupons as Coupon[];
}

export async function toggleAdminCoupon(id: string, active: boolean): Promise<Coupon[]> {
  if (supabase) {
    const { error } = await supabase.from('coupons').update({ active }).eq('id', id);
    if (error) throw new Error(error.message);
    return await fetchAdminCoupons();
  }
  const res = await fetch(`/api/admin/coupons/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ active }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در تغییر وضعیت کد تخفیف');
  return json.coupons as Coupon[];
}

export async function deleteAdminCoupon(id: string): Promise<Coupon[]> {
  if (supabase) {
    const { error } = await supabase.from('coupons').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return await fetchAdminCoupons();
  }
  const res = await fetch(`/api/admin/coupons/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در حذف کد تخفیف');
  return json.coupons as Coupon[];
}

export async function fetchAdminCustomers(existingOrders?: Order[]): Promise<CustomerSummary[]> {
  if (supabase) {
    const orders = existingOrders ?? (await fetchAdminOrders());
    const map = new Map<string, CustomerSummary>();
    for (const o of orders) {
      const existing = map.get(o.customerPhone);
      if (!existing) {
        map.set(o.customerPhone, {
          customerPhone: o.customerPhone,
          customerName: o.customerName,
          city: o.city,
          ordersCount: 1,
          totalSpentToman: o.totalToman,
          lastOrderAt: o.createdAt,
        });
      } else {
        existing.ordersCount += 1;
        existing.totalSpentToman += o.totalToman;
      }
    }
    return Array.from(map.values());
  }
  const res = await fetch('/api/admin/customers', { headers: authHeaders() });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در دریافت مشتریان');
  return json.customers as CustomerSummary[];
}

export async function uploadAssetFile(
  file: File,
  kind: 'image' | 'model',
): Promise<string> {
  if (supabase) {
    const bucket = kind === 'model' ? 'product-models' : 'product-images';
    const contentType = file.type || (kind === 'model' ? 'model/gltf-binary' : 'image/jpeg');
    const allowedTypes =
      kind === 'model'
        ? new Set(['model/gltf-binary', 'model/gltf+json', 'application/octet-stream'])
        : new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
    const maxBytes = kind === 'model' ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (!allowedTypes.has(contentType)) {
      throw new Error(kind === 'model' ? 'فرمت مدل سه‌بعدی معتبر نیست.' : 'فرمت تصویر محصول معتبر نیست.');
    }
    if (file.size <= 0 || file.size > maxBytes) {
      throw new Error(kind === 'model' ? 'حجم مدل باید کمتر از ۵۰ مگابایت باشد.' : 'حجم تصویر باید کمتر از ۱۰ مگابایت باشد.');
    }
    const extByType: Record<string, string> =
      kind === 'model'
        ? { 'model/gltf-binary': 'glb', 'model/gltf+json': 'gltf', 'application/octet-stream': 'glb' }
        : { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
    const path = `${crypto.randomUUID()}.${extByType[contentType]}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file, {
      upsert: false,
      contentType,
    });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'خطا در آپلود فایل');
  return json.url as string;
}

export async function checkTripoSRHealth(): Promise<{
  configured: boolean;
  reachable: boolean;
  message: string;
}> {
  const clientEndpoint = (import.meta.env.VITE_TRIPOSR_ENDPOINT || '').trim();
  if (supabase && clientEndpoint) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const r = await fetch(`${clientEndpoint.replace(/\/$/, '')}/health`, {
        signal: controller.signal,
      });
      clearTimeout(timer);
      return {
        configured: true,
        reachable: r.ok,
        message: r.ok
          ? 'سرویس محلی TripoSR متصل و آماده تبدیل است.'
          : 'سرور TripoSR پاسخ خطا داد.',
      };
    } catch {
      return {
        configured: true,
        reachable: false,
        message: 'اتصال به سرور TripoSR برقرار نشد.',
      };
    }
  }
  if (supabase && !clientEndpoint) {
    return {
      configured: false,
      reachable: false,
      message:
        'آدرس VITE_TRIPOSR_ENDPOINT تنظیم نشده است. می‌توانید مدل GLB را دستی بارگذاری کنید.',
    };
  }
  const res = await fetch('/api/admin/triposr/health', { headers: authHeaders() });
  return (await res.json()) as {
    configured: boolean;
    reachable: boolean;
    message: string;
  };
}

export async function runTripoSRConversion(files: {
  front: File;
  back?: File;
  left?: File;
  right?: File;
}): Promise<string> {
  const clientEndpoint = (import.meta.env.VITE_TRIPOSR_ENDPOINT || '').trim();
  if (supabase) {
    if (!clientEndpoint) {
      throw new Error(
        'سرویس TripoSR متصل نیست. لطفاً فایل GLB را از خروجی سرور شخصی خود به‌صورت دستی آپلود کنید.',
      );
    }
    const form = new FormData();
    form.append('front', files.front);
    if (files.back) form.append('back', files.back);
    if (files.left) form.append('left', files.left);
    if (files.right) form.append('right', files.right);

    const r = await fetch(`${clientEndpoint.replace(/\/$/, '')}/convert`, {
      method: 'POST',
      body: form,
    });
    if (!r.ok) throw new Error('خطا در تبدیل تصویر توسط سرور TripoSR');
    const blob = await r.blob();
    const glbFile = new File([blob], `triposr-${Date.now()}.glb`, { type: 'model/gltf-binary' });
    return await uploadAssetFile(glbFile, 'model');
  }

  const form = new FormData();
  form.append('front', files.front);
  if (files.back) form.append('back', files.back);
  if (files.left) form.append('left', files.left);
  if (files.right) form.append('right', files.right);

  const res = await fetch('/api/admin/triposr/convert', {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'سرویس TripoSR در دسترس نیست.');
  }
  return json.modelGlbUrl as string;
}
