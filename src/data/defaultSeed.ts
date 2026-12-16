import type { Category, Coupon, Product, SiteTexts, StoreSettings } from '../types/store.ts';

/**
 * Safe local defaults used when the store API/database is not configured.
 * Product records are intentionally empty rather than inventing products or prices.
 */

export const DEFAULT_SITE_TEXTS: SiteTexts = {
  headerSupportCta: 'پشتیبانی',
  heroSecondaryCta: 'درباره ما',
  feature1Title: 'کیفیت انتخاب‌شده',
  feature1Desc: 'توجه به جزئیات و کیفیت محصولات',
  feature2Title: 'ارسال سفارش',
  feature2Desc: 'هماهنگی ارسال پس از ثبت سفارش',
  feature3Title: 'خرید مطمئن',
  feature3Desc: 'پشتیبانی در مسیر خرید',
  lookbookEyebrow: 'SOHA ATELIER',
  lookbookTitle: 'نگاهی به کلکسیون',
  lookbookCta: 'مشاهده محصولات',
  lookbookHighlightLabel: 'منتخب آتلیه',
  lookbookHighlightCta: 'مشاهده جزئیات',
  catalogEyebrow: 'COLLECTION',
  catalogTitle: 'محصولات فروشگاه',
  productPaymentBadge: 'روش‌های پرداخت',
  productSizeGuideLabel: 'راهنمای سایز',
  productAddToCartLabel: 'افزودن به سبد خرید',
  productFabricHeading: 'جنس پارچه',
  productSpecsHeading: 'مشخصات محصول',
  productRelatedEyebrow: 'YOU MAY ALSO LIKE',
  productRelatedTitle: 'محصولات مرتبط',
  trackingEyebrow: 'ORDER STATUS',
  trackingTitle: 'پیگیری سفارش',
  aboutEyebrow: 'ABOUT SOHA',
  footerContactTitle: 'ارتباط با ما',
  footerPoliciesTitle: 'راهنمای خرید',
  footerQuickLinksTitle: 'دسترسی سریع',
  footerCopyrightNote: 'تمامی حقوق برای آتلیه سُها محفوظ است.',
};

export const DEFAULT_CATEGORIES: Category[] = [
  { slug: 'tshirts', nameFa: 'تیشرت', descriptionFa: 'تیشرت‌های فروشگاه', sortOrder: 1 },
  { slug: 'shirts', nameFa: 'پیراهن', descriptionFa: 'پیراهن‌های فروشگاه', sortOrder: 2 },
  { slug: 'jeans', nameFa: 'جین', descriptionFa: 'محصولات جین', sortOrder: 3 },
  { slug: 'pants', nameFa: 'شلوار', descriptionFa: 'انواع شلوار', sortOrder: 4 },
  { slug: 'hoodies', nameFa: 'هودی', descriptionFa: 'هودی و لباس گرم', sortOrder: 5 },
  { slug: 'other', nameFa: 'سایر محصولات', descriptionFa: 'سایر محصولات فروشگاه', sortOrder: 6 },
];

export const DEFAULT_DEMO_PRODUCTS: Product[] = [];

// No invented or sample discount codes are enabled by default.
export const DEFAULT_COUPONS: Coupon[] = [];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'آتلیه سُها',
  storeTagline: 'بوتیک آنلاین پوشاک',
  logoUrl: '',
  phone: '',
  whatsapp: '',
  address: '',
  city: '',
  workingHours: '',
  instagramUrl: '',
  telegramUrl: '',
  aboutText: 'به آتلیه سُها خوش آمدید.',
  shippingPolicy: '',
  returnPolicy: '',
  supportInfo: '',
  heroBanners: [
    {
      id: 'default-hero',
      title: 'به آتلیه سُها خوش آمدید',
      subtitle: 'برای مشاهده محصولات، کلکسیون فروشگاه را دنبال کنید.',
      ctaText: 'مشاهده محصولات',
      targetView: 'catalog',
      active: true,
    },
  ],
  paymentMethods: {
    cod: {
      enabled: false,
      title: 'پرداخت در محل',
      description: 'در حال حاضر تنظیم نشده است.',
    },
    bank_transfer: {
      enabled: false,
      title: 'کارت به کارت',
      description: 'در حال حاضر تنظیم نشده است.',
    },
  },
  siteTexts: DEFAULT_SITE_TEXTS,
};
