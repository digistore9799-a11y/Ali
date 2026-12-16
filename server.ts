import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_DEMO_PRODUCTS,
  DEFAULT_SITE_TEXTS,
  DEFAULT_STORE_SETTINGS,
} from './src/data/defaultSeed.ts';
import type {
  Category,
  Coupon,
  CustomerSummary,
  DatabasePayload,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  StoreSettings,
} from './src/types/store.ts';

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'store-db.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Ephemeral fallback signing key per server boot when SESSION_SECRET is unset
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface AdminCredentialRecord {
  email: string;
  passwordHash: string; // salt:scryptHex
  createdAt: string;
}

function readDb(): DatabasePayload {
  if (!fs.existsSync(DB_FILE)) {
    const initial: DatabasePayload = {
      storeSettings: DEFAULT_STORE_SETTINGS,
      categories: DEFAULT_CATEGORIES,
      products: DEFAULT_DEMO_PRODUCTS,
      orders: [],
      coupons: DEFAULT_COUPONS,
    };
    writeDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabasePayload>;
    return {
      storeSettings: {
        ...DEFAULT_STORE_SETTINGS,
        ...(parsed.storeSettings || {}),
        siteTexts: {
          ...DEFAULT_SITE_TEXTS,
          ...(parsed.storeSettings?.siteTexts || {}),
        },
      },
      categories: parsed.categories?.length ? parsed.categories : DEFAULT_CATEGORIES,
      products: Array.isArray(parsed.products) ? parsed.products : DEFAULT_DEMO_PRODUCTS,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : DEFAULT_COUPONS,
    };
  } catch {
    return {
      storeSettings: DEFAULT_STORE_SETTINGS,
      categories: DEFAULT_CATEGORIES,
      products: DEFAULT_DEMO_PRODUCTS,
      orders: [],
      coupons: DEFAULT_COUPONS,
    };
  }
}

function writeDb(data: DatabasePayload): void {
  const tmpFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function readAdminAuth(): AdminCredentialRecord | null {
  if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
  try {
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as AdminCredentialRecord;
    if (parsed.email && parsed.passwordHash) return parsed;
    return null;
  } catch {
    return null;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: email,
      role: 'admin',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { sub: string; role: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      sub: string;
      role: string;
      exp: number;
    };
    if (decoded.exp < Date.now() || decoded.role !== 'admin') return null;
    return { sub: decoded.sub, role: decoded.role };
  } catch {
    return null;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const verified = token ? verifyToken(token) : null;
  if (!verified) {
    res.status(401).json({ error: 'احراز هویت مدیر الزامی است.' });
    return;
  }
  (req as Request & { adminEmail?: string }).adminEmail = verified.sub;
  next();
}

function toAsciiDigits(input: string): string {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  let out = '';
  for (const ch of input) {
    const pIdx = persianDigits.indexOf(ch);
    const aIdx = arabicDigits.indexOf(ch);
    if (pIdx >= 0) out += String(pIdx);
    else if (aIdx >= 0) out += String(aIdx);
    else out += ch;
  }
  return out;
}

function normalizePhone(phone: string): string {
  const ascii = toAsciiDigits(phone).replace(/[^0-9]/g, '');
  if (ascii.startsWith('0098') && ascii.length >= 14) return `0${ascii.slice(4)}`;
  if (ascii.startsWith('98') && ascii.length === 12) return `0${ascii.slice(2)}`;
  if (ascii.startsWith('9') && ascii.length === 10) return `0${ascii}`;
  return ascii;
}

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MODEL_EXT = new Set(['.glb', '.gltf']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 35 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_EXT.has(ext) || ALLOWED_MODEL_EXT.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('فرمت فایل مجاز نیست. فقط تصاویر JPG/PNG/WEBP و مدل‌های GLB/GLTF مجاز هستند.'));
    }
  },
});

const receiptUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_EXT.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('لطفاً تصویر فیش واریزی را با فرمت JPG، PNG یا WEBP آپلود کنید.'));
    }
  },
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  });

  // Serve uploaded images and GLB/GLTF files safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.glb')) {
          res.setHeader('Content-Type', 'model/gltf-binary');
        } else if (filePath.endsWith('.gltf')) {
          res.setHeader('Content-Type', 'model/gltf+json');
        }
      },
    }),
  );

  // SEO Routes
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const db = readDb();
    const urls = [
      `${baseUrl}/`,
      `${baseUrl}/?view=catalog`,
      `${baseUrl}/?view=about`,
      `${baseUrl}/?view=track`,
      ...db.products.map((p) => `${baseUrl}/?product=${encodeURIComponent(p.slug)}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url>\n    <loc>${u}</loc>\n    <changefreq>daily</changefreq>\n  </url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Public Storefront Bootstrap
  app.get('/api/store', (_req, res) => {
    const db = readDb();
    res.json({
      storeSettings: db.storeSettings,
      categories: db.categories,
      products: db.products,
    });
  });

  // Customer Bank Transfer Receipt Image Upload (max 5MB, images only)
  app.post('/api/upload/receipt', receiptUpload.single('file'), (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'تصویر فیش انتخاب نشده است.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, req.file.filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'مسیر فایل نامعتبر است.' });
      return;
    }
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });

  // Public Coupon Code Validation
  app.post('/api/coupons/validate', (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const subtotalToman = Math.max(0, Number(req.body?.subtotalToman || 0));
    if (!code) {
      res.status(400).json({ error: 'کد تخفیف را وارد کنید.' });
      return;
    }
    const db = readDb();
    const coupon = (db.coupons || []).find((c) => c.code.toUpperCase() === code && c.active);
    if (!coupon) {
      res.status(404).json({ error: 'کد تخفیف نامعتبر یا منقضی شده است.' });
      return;
    }
    if (subtotalToman < coupon.minOrderToman) {
      res.status(400).json({
        error: `حداقل مبلغ سبد برای استفاده از این کد ${coupon.minOrderToman.toLocaleString('fa-IR')} تومان است.`,
      });
      return;
    }
    const discountAmountToman = Math.round((subtotalToman * coupon.percent) / 100);
    res.json({
      code: coupon.code,
      percent: coupon.percent,
      discountAmountToman,
    });
  });

  // Real Order Submission (Validates items, stock & optional coupon, computes authoritative totals)
  app.post('/api/orders', (req, res) => {
    const body = req.body as {
      customerName?: string;
      customerPhone?: string;
      city?: string;
      deliveryAddress?: string;
      postalCode?: string;
      paymentMethod?: string;
      paymentNote?: string;
      receiptImageUrl?: string;
      discountCode?: string;
      items?: Array<{
        productId: string;
        colorName: string;
        colorHex: string;
        size: string;
        quantity: number;
      }>;
    };

    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').trim();
    const city = String(body.city || '').trim();
    const deliveryAddress = String(body.deliveryAddress || '').trim();
    const postalCode = String(body.postalCode || '').trim();
    const paymentMethod = body.paymentMethod;
    const paymentNote = String(body.paymentNote || '').trim().slice(0, 400);

    if (customerName.length < 2) {
      res.status(400).json({ error: 'نام و نام خانوادگی معتبر وارد کنید.' });
      return;
    }
    const normalizedPhone = normalizePhone(customerPhone);
    if (normalizedPhone.length < 10) {
      res.status(400).json({ error: 'شماره تماس معتبر وارد کنید.' });
      return;
    }
    if (deliveryAddress.length < 6) {
      res.status(400).json({ error: 'نشانی دقیق تحویل را وارد کنید.' });
      return;
    }
    if (paymentMethod !== 'cod' && paymentMethod !== 'bank_transfer') {
      res.status(400).json({ error: 'روش پرداخت انتخاب‌شده معتبر نیست.' });
      return;
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'سبد خرید خالی است.' });
      return;
    }

    const db = readDb();
    const orderItems: OrderItem[] = [];
    let totalToman = 0;

    for (const reqItem of body.items) {
      const qty = Math.floor(Number(reqItem.quantity || 0));
      if (qty <= 0) {
        res.status(400).json({ error: 'تعداد محصول نامعتبر است.' });
        return;
      }
      const product = db.products.find((p) => p.id === reqItem.productId);
      if (!product) {
        res.status(404).json({ error: 'یکی از محصولات سبد خرید یافت نشد.' });
        return;
      }
      if (product.stockQuantity < qty) {
        res.status(409).json({
          error: `موجودی «${product.nameFa}» کافی نیست (موجودی فعلی: ${product.stockQuantity}).`,
        });
        return;
      }

      const unitPrice = product.discountPriceToman ?? product.priceToman;
      totalToman += unitPrice * qty;
      product.stockQuantity -= qty;

      orderItems.push({
        productId: product.id,
        productName: product.nameFa,
        productImage: product.images[0] || '',
        colorName: String(reqItem.colorName || product.colors[0]?.nameFa || 'پیش‌فرض'),
        colorHex: String(reqItem.colorHex || product.colors[0]?.hex || '#232328'),
        size: String(reqItem.size || product.sizes[0] || 'Free'),
        quantity: qty,
        unitPriceToman: unitPrice,
      });
    }

    const rawReceipt = String(body.receiptImageUrl || '').trim();
    const receiptImageUrl =
      rawReceipt.startsWith('/uploads/') ||
      rawReceipt.startsWith('https://') ||
      rawReceipt.startsWith('http://')
        ? rawReceipt
        : undefined;

    let discountCode: string | undefined;
    let discountAmountToman = 0;
    const requestedCode = String(body.discountCode || '').trim().toUpperCase();
    if (requestedCode) {
      const coupon = (db.coupons || []).find(
        (c) => c.code.toUpperCase() === requestedCode && c.active,
      );
      if (coupon && totalToman >= coupon.minOrderToman) {
        discountCode = coupon.code;
        discountAmountToman = Math.round((totalToman * coupon.percent) / 100);
        totalToman = Math.max(0, totalToman - discountAmountToman);
      }
    }

    const now = new Date().toISOString();
    const orderCode = `SOHA-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const newOrder: Order = {
      id: crypto.randomUUID(),
      orderCode,
      customerName,
      customerPhone,
      city,
      deliveryAddress,
      postalCode,
      trackingPostalCode: '',
      paymentMethod,
      paymentNote,
      receiptImageUrl,
      discountCode,
      discountAmountToman,
      status: 'pending',
      items: orderItems,
      totalToman,
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(newOrder);
    writeDb(db);
    res.status(201).json({ order: newOrder });
  });

  // Real Order Tracking (requires matching orderCode + phone)
  app.get('/api/orders/track', (req, res) => {
    const code = toAsciiDigits(String(req.query.code || '')).trim().toUpperCase();
    const phone = normalizePhone(String(req.query.phone || ''));
    if (!code || phone.length < 7) {
      res.status(400).json({ error: 'کد پیگیری و شماره تماس هر دو الزامی هستند.' });
      return;
    }
    const db = readDb();
    const match = db.orders.find(
      (o) =>
        toAsciiDigits(o.orderCode).trim().toUpperCase() === code &&
        normalizePhone(o.customerPhone) === phone,
    );
    if (!match) {
      res.status(404).json({ error: 'سفارشی با این کد پیگیری و شماره تماس یافت نشد.' });
      return;
    }
    res.json({ order: match });
  });

  // Order history lookup by verified phone number (for customer order history view)
  app.get('/api/orders/history', (req, res) => {
    const phone = normalizePhone(String(req.query.phone || ''));
    if (phone.length < 10) {
      res.status(400).json({ error: 'شماره تماس معتبر وارد کنید.' });
      return;
    }
    const db = readDb();
    const orders = db.orders.filter((o) => normalizePhone(o.customerPhone) === phone);
    res.json({ orders });
  });

  // Admin Auth Status & First-Run Bootstrap
  app.get('/api/auth/admin/status', (_req, res) => {
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    const claimed = readAdminAuth();
    res.json({
      envPasscodeSet,
      claimed: Boolean(claimed),
      adminEmail: claimed?.email || null,
    });
  });

  app.post('/api/auth/admin/claim', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      res.status(403).json({
        error: 'رمز مدیر از طریق تنظیمات محیطی سرور (ADMIN_PASSCODE) قفل شده است.',
      });
      return;
    }
    if (readAdminAuth()) {
      res.status(409).json({
        error: 'حساب مدیر قبلاً ثبت شده است. لطفاً با ایمیل و رمز خود وارد شوید.',
      });
      return;
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email.includes('@') || password.length < 8) {
      res.status(400).json({
        error: 'ایمیل معتبر و رمز عبور حداقل ۸ کاراکتری وارد کنید.',
      });
      return;
    }
    const record: AdminCredentialRecord = {
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
    const token = signToken(email);
    res.status(201).json({ token, email });
  });

  app.post('/api/auth/admin/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

    if (envPasscode) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'رمز عبور مدیر نادرست است.' });
        return;
      }
      const adminEmail = email || 'admin@soha-atelier.local';
      res.json({ token: signToken(adminEmail), email: adminEmail });
      return;
    }

    const claimed = readAdminAuth();
    if (!claimed) {
      res.status(412).json({ error: 'هنوز مدیر اول ثبت نشده است.' });
      return;
    }
    if ((email && email !== claimed.email) || !verifyPassword(password, claimed.passwordHash)) {
      res.status(401).json({ error: 'ایمیل یا رمز عبور نادرست است.' });
      return;
    }
    res.json({ token: signToken(claimed.email), email: claimed.email });
  });

  app.get('/api/auth/admin/me', requireAdmin, (req, res) => {
    res.json({ email: (req as Request & { adminEmail?: string }).adminEmail, role: 'admin' });
  });

  // Protected Admin Routes
  app.put('/api/admin/store', requireAdmin, (req, res) => {
    const db = readDb();
    const incoming = req.body as Partial<StoreSettings>;
    db.storeSettings = {
      ...db.storeSettings,
      ...incoming,
      paymentMethods: incoming.paymentMethods || db.storeSettings.paymentMethods,
      heroBanners: Array.isArray(incoming.heroBanners)
        ? incoming.heroBanners
        : db.storeSettings.heroBanners,
      siteTexts: {
        ...DEFAULT_SITE_TEXTS,
        ...(db.storeSettings.siteTexts || {}),
        ...(incoming.siteTexts || {}),
      },
    };
    writeDb(db);
    res.json({ storeSettings: db.storeSettings });
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const db = readDb();
    const { slug, nameFa, descriptionFa, sortOrder } = req.body as Partial<Category>;
    if (!slug || !nameFa) {
      res.status(400).json({ error: 'نام و شناسه دسته‌بندی الزامی است.' });
      return;
    }
    if (db.categories.some((c) => c.slug === slug)) {
      res.status(409).json({ error: 'این شناسه دسته‌بندی قبلاً ثبت شده است.' });
      return;
    }
    const category: Category = {
      slug: String(slug).trim().toLowerCase(),
      nameFa: String(nameFa).trim(),
      descriptionFa: String(descriptionFa || '').trim(),
      sortOrder: Number(sortOrder || db.categories.length + 1),
    };
    db.categories.push(category);
    writeDb(db);
    res.status(201).json({ category, categories: db.categories });
  });

  app.put('/api/admin/categories/:slug', requireAdmin, (req, res) => {
    const db = readDb();
    const cat = db.categories.find((c) => c.slug === req.params.slug);
    if (!cat) {
      res.status(404).json({ error: 'دسته‌بندی یافت نشد.' });
      return;
    }
    if (req.body.nameFa !== undefined) cat.nameFa = String(req.body.nameFa);
    if (req.body.descriptionFa !== undefined) cat.descriptionFa = String(req.body.descriptionFa);
    if (req.body.sortOrder !== undefined) cat.sortOrder = Number(req.body.sortOrder);
    writeDb(db);
    res.json({ category: cat, categories: db.categories });
  });

  app.delete('/api/admin/categories/:slug', requireAdmin, (req, res) => {
    const db = readDb();
    const used = db.products.some((p) => p.categorySlug === req.params.slug);
    if (used) {
      res.status(409).json({ error: 'ابتدا محصولات این دسته‌بندی را منتقل یا حذف کنید.' });
      return;
    }
    db.categories = db.categories.filter((c) => c.slug !== req.params.slug);
    writeDb(db);
    res.json({ categories: db.categories });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const db = readDb();
    const body = req.body as Partial<Product>;
    if (!body.nameFa || body.priceToman === undefined) {
      res.status(400).json({ error: 'نام محصول و قیمت الزامی است.' });
      return;
    }
    const slug =
      (body.slug && body.slug.trim()) ||
      `product-${Date.now().toString(36)}`;
    const newProduct: Product = {
      id: crypto.randomUUID(),
      slug,
      nameFa: String(body.nameFa).trim(),
      descriptionFa: String(body.descriptionFa || '').trim(),
      categorySlug: String(body.categorySlug || 'other'),
      archetype: body.archetype || 'tshirt',
      priceToman: Math.max(0, Number(body.priceToman)),
      discountPriceToman:
        body.discountPriceToman !== null && body.discountPriceToman !== undefined && Number(body.discountPriceToman) > 0
          ? Number(body.discountPriceToman)
          : null,
      fabricInfo: String(body.fabricInfo || '').trim(),
      specifications: Array.isArray(body.specifications) ? body.specifications : [],
      colors: Array.isArray(body.colors) && body.colors.length ? body.colors : [{ nameFa: 'ذغالی', hex: '#232328' }],
      sizes: Array.isArray(body.sizes) && body.sizes.length ? body.sizes : ['M', 'L'],
      stockQuantity: Math.max(0, Number(body.stockQuantity ?? 10)),
      images: Array.isArray(body.images) ? body.images : [],
      modelGlbUrl: String(body.modelGlbUrl || '').trim(),
      triposrStatus: body.triposrStatus || (body.modelGlbUrl ? 'manual_glb' : 'none'),
      triposrViews: body.triposrViews || {},
      isDemo: Boolean(body.isDemo),
      isFeatured: body.isFeatured !== false,
      createdAt: new Date().toISOString(),
    };
    db.products.unshift(newProduct);
    writeDb(db);
    res.status(201).json({ product: newProduct });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'محصول یافت نشد.' });
      return;
    }
    const existing = db.products[idx];
    const incoming = req.body as Partial<Product>;
    const updated: Product = {
      ...existing,
      ...incoming,
      id: existing.id,
      priceToman:
        incoming.priceToman !== undefined ? Math.max(0, Number(incoming.priceToman)) : existing.priceToman,
      discountPriceToman:
        incoming.discountPriceToman === null
          ? null
          : incoming.discountPriceToman !== undefined
            ? Math.max(0, Number(incoming.discountPriceToman))
            : existing.discountPriceToman,
      stockQuantity:
        incoming.stockQuantity !== undefined
          ? Math.max(0, Number(incoming.stockQuantity))
          : existing.stockQuantity,
    };
    db.products[idx] = updated;
    writeDb(db);
    res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== req.params.id);
    if (db.products.length === before) {
      res.status(404).json({ error: 'محصول یافت نشد.' });
      return;
    }
    writeDb(db);
    res.json({ ok: true });
  });

  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const db = readDb();
    res.json({ orders: db.orders });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'سفارش یافت نشد.' });
      return;
    }
    const allowed: OrderStatus[] = [
      'pending',
      'confirmed',
      'preparing',
      'shipped',
      'delivered',
      'cancelled',
    ];
    if (req.body?.status !== undefined) {
      const status = req.body.status as OrderStatus;
      if (!allowed.includes(status)) {
        res.status(400).json({ error: 'وضعیت سفارش نامعتبر است.' });
        return;
      }
      order.status = status;
    }
    if (req.body?.trackingPostalCode !== undefined) {
      order.trackingPostalCode = String(req.body.trackingPostalCode || '').trim().slice(0, 64);
    }
    order.updatedAt = new Date().toISOString();
    writeDb(db);
    res.json({ order });
  });

  // Admin Coupons Management
  app.get('/api/admin/coupons', requireAdmin, (_req, res) => {
    const db = readDb();
    res.json({ coupons: db.coupons || [] });
  });

  app.post('/api/admin/coupons', requireAdmin, (req, res) => {
    const db = readDb();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const percent = Math.min(90, Math.max(1, Number(req.body?.percent || 0)));
    const minOrderToman = Math.max(0, Number(req.body?.minOrderToman || 0));
    if (!code || code.length < 3 || !percent) {
      res.status(400).json({ error: 'کد تخفیف (حداقل ۳ کاراکتر) و درصد معتبر وارد کنید.' });
      return;
    }
    const coupons = db.coupons || [];
    if (coupons.some((c) => c.code.toUpperCase() === code)) {
      res.status(409).json({ error: 'این کد تخفیف قبلاً ثبت شده است.' });
      return;
    }
    const coupon: Coupon = {
      id: crypto.randomUUID(),
      code,
      percent,
      minOrderToman,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.coupons = [coupon, ...coupons];
    writeDb(db);
    res.status(201).json({ coupon, coupons: db.coupons });
  });

  app.patch('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const coupons = db.coupons || [];
    const target = coupons.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'کد تخفیف یافت نشد.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') target.active = req.body.active;
    db.coupons = coupons;
    writeDb(db);
    res.json({ coupons: db.coupons });
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const db = readDb();
    db.coupons = (db.coupons || []).filter((c) => c.id !== req.params.id);
    writeDb(db);
    res.json({ coupons: db.coupons });
  });

  app.get('/api/admin/customers', requireAdmin, (_req, res) => {
    const db = readDb();
    const map = new Map<string, CustomerSummary>();
    for (const order of db.orders) {
      const key = normalizePhone(order.customerPhone) || order.customerPhone;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          customerPhone: order.customerPhone,
          customerName: order.customerName,
          city: order.city,
          ordersCount: 1,
          totalSpentToman: order.totalToman,
          lastOrderAt: order.createdAt,
        });
      } else {
        existing.ordersCount += 1;
        existing.totalSpentToman += order.totalToman;
        if (order.createdAt > existing.lastOrderAt) {
          existing.lastOrderAt = order.createdAt;
        }
      }
    }
    res.json({ customers: Array.from(map.values()) });
  });

  // Real File Upload for Images & GLB/GLTF 3D Models
  app.post('/api/admin/upload', requireAdmin, upload.single('file'), (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'فایلی انتخاب نشده است.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, req.file.filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'مسیر فایل نامعتبر است.' });
      return;
    }
    res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.originalname,
      size: req.file.size,
    });
  });

  // Real Self-Hosted TripoSR Integration (never fakes conversion)
  app.get('/api/admin/triposr/health', requireAdmin, async (_req, res) => {
    const endpoint = (process.env.TRIPOSR_SERVICE_URL || '').trim();
    if (!endpoint) {
      res.json({
        configured: false,
        reachable: false,
        message:
          'متغیر TRIPOSR_SERVICE_URL تنظیم نشده است. می‌توانید سرور متن‌باز TripoSR را روی سیستم شخصی اجرا کنید یا فایل GLB را دستی بارگذاری نمایید.',
      });
      return;
    }
    try {
      const parsed = new URL(endpoint);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        res.json({ configured: true, reachable: false, message: 'پروتکل آدرس TripoSR نامعتبر است.' });
        return;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const r = await fetch(`${endpoint.replace(/\/$/, '')}/health`, { signal: controller.signal });
      clearTimeout(timer);
      res.json({
        configured: true,
        reachable: r.ok,
        message: r.ok
          ? 'سرویس محلی TripoSR متصل و آماده تبدیل است.'
          : `سرویس TripoSR پاسخ خطا داد (${r.status}).`,
      });
    } catch {
      res.json({
        configured: true,
        reachable: false,
        message: 'اتصال به سرور TripoSR برقرار نشد. لطفاً از اجرای سرویس یا آپلود دستی GLB استفاده کنید.',
      });
    }
  });

  app.post(
    '/api/admin/triposr/convert',
    requireAdmin,
    upload.fields([
      { name: 'front', maxCount: 1 },
      { name: 'back', maxCount: 1 },
      { name: 'left', maxCount: 1 },
      { name: 'right', maxCount: 1 },
    ]),
    async (req, res) => {
      const endpoint = (process.env.TRIPOSR_SERVICE_URL || '').trim();
      if (!endpoint) {
        res.status(503).json({
          available: false,
          error:
            'سرویس هوش مصنوعی TripoSR روی سرور متصل نیست. هیچ تبدیل جعلی انجام نمی‌شود؛ لطفاً پس از اجرای سرور TripoSR یا از طریق آپلود دستی GLB مدل سه‌بعدی را بارگذاری کنید.',
        });
        return;
      }

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const frontFile = files?.front?.[0];
      if (!frontFile) {
        res.status(400).json({ error: 'حداقل تصویر نمای روبرو (Front View) برای تبدیل الزامی است.' });
        return;
      }

      try {
        const parsed = new URL(endpoint);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          res.status(400).json({ error: 'آدرس سرویس TripoSR نامعتبر است.' });
          return;
        }
        const formData = new FormData();
        for (const key of ['front', 'back', 'left', 'right'] as const) {
          const f = files?.[key]?.[0];
          if (f) {
            const buf = fs.readFileSync(f.path);
            formData.append(key, new Blob([buf], { type: f.mimetype }), f.originalname);
          }
        }
        const upstream = await fetch(`${endpoint.replace(/\/$/, '')}/convert`, {
          method: 'POST',
          body: formData,
        });
        if (!upstream.ok) {
          res.status(502).json({
            available: false,
            error: `سرویس TripoSR خطای ${upstream.status} برگرداند. امکان تبدیل خودکار میسر نشد.`,
          });
          return;
        }
        const arrayBuf = await upstream.arrayBuffer();
        const outFilename = `triposr-${Date.now()}-${crypto.randomUUID().slice(0, 6)}.glb`;
        const outPath = path.resolve(UPLOADS_DIR, outFilename);
        fs.writeFileSync(outPath, Buffer.from(arrayBuf));
        res.json({
          available: true,
          modelGlbUrl: `/uploads/${outFilename}`,
        });
      } catch {
        res.status(503).json({
          available: false,
          error:
            'سرور TripoSR در دسترس نیست. می‌توانید مدل GLB خروجی‌گرفته‌شده را به‌صورت دستی آپلود کنید.',
        });
      }
    },
  );

  // Error handler for multer & JSON parsing
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ error: err.message || 'خطا در پردازش درخواست.' });
  });

  // Mount Vite middlewares in development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SOHA Atelier server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
