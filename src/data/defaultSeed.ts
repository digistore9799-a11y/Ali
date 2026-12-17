import type {
  Category,
  Coupon,
  CraftPillarConfig,
  EnamadConfig,
  FitProfileConfig,
  PantsSizeRow,
  Product,
  SilhouetteCardConfig,
  SiteTexts,
  StoreSettings,
} from '../types/store.ts';

/**
 * Safe local defaults for پوشاک بلک جین (Black Jean — Men's Denim & Trousers Specialist).
 */

export const DEFAULT_SILHOUETTE_CARDS: SilhouetteCardConfig[] = [
  {
    id: 'selvedge',
    title: 'جین راسته و سلوج',
    enSubtitle: 'STRAIGHT SELVEDGE',
    specLine: 'دنیم ۱۳.۵ اونس · دوخت زنجیره‌ای',
    image: '/src/assets/images/cut_black_slim_selvedge_1797467185395.jpg',
    targetSlug: 'jeans',
  },
  {
    id: 'mom-fit',
    title: 'جین مام فیت مردانه',
    enSubtitle: 'MENS MOM FIT',
    specLine: 'فاق بلند ۳۰ سانتی · آزاد در ران و مخروطی در مچ',
    image: '/src/assets/images/cut_mens_mom_fit_1797467776870.jpg',
    targetSlug: 'mom-fit',
  },
  {
    id: 'baggy',
    title: 'جین بگ و واید لگ',
    enSubtitle: 'BAGGY & WIDE LEG',
    specLine: 'برش آزاد شهری · افت طبیعی روی کفش',
    image: '/src/assets/images/cut_mens_baggy_jeans_1797467776187.jpg',
    targetSlug: 'baggy',
  },
  {
    id: 'tailored',
    title: 'شلوار پارچه‌ای کلاسیک',
    enSubtitle: 'TAILORED TROUSERS',
    specLine: 'فاستونی و پشم لطیف · خط اتوی ماندگار',
    image: '/src/assets/images/product_pants_tailored_1797447497191.jpg',
    targetSlug: 'pants',
  },
  {
    id: 'cargo',
    title: 'شلوار کارگو و کتان',
    enSubtitle: 'UTILITY CARGO',
    specLine: 'کتان سنگین مقاوم · جیب‌های مخفی',
    image: '/src/assets/images/cut_black_cargo_pants_1797467184528.jpg',
    targetSlug: 'cargo',
  },
];

export const DEFAULT_FIT_PROFILES: FitProfileConfig[] = [
  {
    id: 'straight',
    label: 'راسته کلاسیک',
    code: 'BJ-01 STRAIGHT',
    rise: '۲۷ سانتی‌متر (فاق استاندارد)',
    thigh: '۳۰ سانتی‌متر (عرض یک‌طرف سایز ۳۲)',
    hem: '۲۰ سانتی‌متر (دور دمپا ۴۰)',
    weight: '۱۳.۵ اونس دنیم سلوج',
    feel: 'ایستایی متعادل از ران تا مچ، مناسب استفاده روزمره و استایل مینیمال بدون چسبندگی.',
    pairing: 'کتانی چرمی مینیمال، بوت چلسی یا لوفر',
    targetSlug: 'jeans',
    legTopWidth: 28,
    legBottomWidth: 24,
  },
  {
    id: 'mom-fit',
    label: 'مام فیت مردانه',
    code: 'BJ-02 MENS MOM FIT',
    rise: '۳۰ سانتی‌متر (فاق بلند راحت)',
    thigh: '۳۲.۵ سانتی‌متر (آزاد در باسن و ران)',
    hem: '۱۷.۵ سانتی‌متر (دور دمپا ۳۵ · مخروطی)',
    weight: '۱۳ اونس دنیم ۱۰۰٪ پنبه',
    feel: 'برش فاق‌بلند با فضای راحت در باسن و ران که به‌آرامی تا مچ باریک می‌شود؛ ترکیبی از راحتی و فرم تمیز.',
    pairing: 'کتانی رترو، اسنیکر تخت یا بوت بندی کوتاه',
    targetSlug: 'mom-fit',
    legTopWidth: 33,
    legBottomWidth: 19,
  },
  {
    id: 'baggy',
    label: 'بگ و واید لگ',
    code: 'BJ-03 WIDE BAGGY',
    rise: '۳۲ سانتی‌متر (فاق بلند آزاد)',
    thigh: '۳۵ سانتی‌متر (برش پهن شهری)',
    hem: '۲۵ سانتی‌متر (دور دمپا ۵۰)',
    weight: '۱۴ اونس دنیم سنگین',
    feel: 'حجم آزاد در ران و ساق با افت معماری روی کفش، انتخاب اول استایل‌های استریت‌استایل مردانه.',
    pairing: 'کتانی‌های حجیم شهری و دربی‌های تخت',
    targetSlug: 'baggy',
    legTopWidth: 36,
    legBottomWidth: 34,
  },
  {
    id: 'tailored',
    label: 'پارچه‌ای خوش‌فرم',
    code: 'BJ-04 TAILORED',
    rise: '۲۸ سانتی‌متر (فاق متوسط با ساسون)',
    thigh: '۲۹.۵ سانتی‌متر (الگوی خیاطی)',
    hem: '۱۹ سانتی‌متر (دور دمپا ۳۸)',
    weight: '۳۱۰ گرم فاستونی و پشم',
    feel: 'الگوی خیاطی تمیز با خط اتوی مشخص که هم در محیط کاری و هم استایل اسمارت‌کژوال می‌درخشد.',
    pairing: 'لوفر جیر، دربی چرمی یا کتانی ساده',
    targetSlug: 'pants',
    legTopWidth: 27,
    legBottomWidth: 21,
  },
  {
    id: 'cargo',
    label: 'کارگو و کتان شهری',
    code: 'BJ-05 UTILITY CARGO',
    rise: '۲۸.۵ سانتی‌متر (فاق استاندارد منعطف)',
    thigh: '۳۱.۵ سانتی‌متر (راحت و کاربردی)',
    hem: '۲۱ سانتی‌متر (دور دمپا ۴۲ · قابل تنظیم)',
    weight: '۳۴۰ گرم کتان ریپس‌تاپ',
    feel: 'بافت مقاوم با جیب‌های هم‌سطح بدنه که بدون شلوغی اضافه، کارایی و فرم مدرن مردانه می‌دهد.',
    pairing: 'بوت کار، کتانی رانینگ کلاسیک',
    targetSlug: 'cargo',
    legTopWidth: 30,
    legBottomWidth: 23,
  },
];

export const DEFAULT_CRAFT_PILLARS: CraftPillarConfig[] = [
  {
    index: '۰۱.',
    title: 'تخصص ۱۰۰٪ در شلوار مردانه',
    body: 'برخلاف فروشگاه‌های عمومی، تمام انرژی طراحی، الگو و کنترل کیفیت بلک جین منحصراً روی یک پوشاک متمرکز است: شلوار مردانه‌ای که دقیقاً روی تن بنشیند.',
  },
  {
    index: '۰۲.',
    title: 'دنیم سنگین، کتان مقاوم و فاستونی اصیل',
    body: 'هر پارچه بر اساس ثبات رنگ مشکی و ذغالی، برگشت‌پذیری زانو و لطافت سطح داخلی انتخاب می‌شود تا پس از شست‌وشو تغییر فرم ندهد.',
  },
  {
    index: '۰۳.',
    title: 'ارسال اختصاصی و ضمانت تعویض سایز',
    body: 'سفارش شما با بسته‌بندی اختصاصی بلک جین ارسال می‌شود و در صورت نیاز به تغییر سایز، پشتیبانی سریع همراه شماست.',
  },
];

export const DEFAULT_PANTS_SIZE_ROWS: PantsSizeRow[] = [
  { size: '28', waist: '۷۲', hip: '۹۲', length: '۱۰۰' },
  { size: '30', waist: '۷۷', hip: '۹۶', length: '۱۰۲' },
  { size: '32', waist: '۸۲', hip: '۱۰۱', length: '۱۰۴' },
  { size: '34', waist: '۸۷', hip: '۱۰۶', length: '۱۰۵' },
  { size: '36', waist: '۹۲', hip: '۱۱۱', length: '۱۰۶' },
  { size: '38', waist: '۹۷', hip: '۱۱۶', length: '۱۰۷' },
];

export const DEFAULT_ENAMAD_CONFIG: EnamadConfig = {
  enabled: true,
  title: 'eNAMAD.ir',
  subtitle: 'جهت اطمینان کلیک نمایید',
  stars: 1,
  enamadId: '',
  enamadCode: '',
  verifyUrl: '',
  imageUrl: '',
};

export const DEFAULT_SITE_TEXTS: SiteTexts = {
  headerSupportCta: 'پشتیبانی',
  heroSecondaryCta: 'آزمایشگاه فیت شلوار',
  heroEditionEyebrow: 'BLACK JEAN MENSWEAR',
  heroEditionLine: 'تخصص انحصاری در شلوار جین، مام فیت، بگ، پارچه‌ای و کارگو مردانه',
  feature1Title: 'تخصص انحصاری در شلوار مردانه',
  feature1Desc: 'تمرکز کامل روی برش، فاق و ایستایی شلوار و جین',
  feature2Title: 'ارسال سریع سراسری',
  feature2Desc: 'بسته‌بندی اختصاصی بلک جین و رهگیری پستی',
  feature3Title: 'ضمانت تعویض سایز',
  feature3Desc: 'پشتیبانی دقیق قبل و بعد از ثبت سفارش',
  silhouettesEyebrow: 'MENS DENIM & TROUSER SILHOUETTES',
  silhouettesTitle: 'مرور بر اساس فرم و برش شلوار',
  silhouettesSubtitle:
    'در پوشاک بلک جین تمام تمرکز روی یک چیز است: شلوار مردانه خوش‌فرم. برش دلخواه خود را انتخاب کنید تا مدل‌های متناسب نمایش داده شوند.',
  silhouetteCards: DEFAULT_SILHOUETTE_CARDS,
  lookbookEyebrow: 'BLACK JEAN · SIGNATURE',
  lookbookTitle: 'نگاهی به مدل‌های شاخص',
  lookbookCta: 'مشاهده همه شلوارها',
  lookbookHighlightLabel: 'انتخاب ویژه بلک جین',
  lookbookHighlightCta: 'مشاهده جزئیات',
  catalogEyebrow: 'MENS DENIM & TROUSERS',
  catalogTitle: 'کلکسیون شلوار و جین مردانه',
  fitLabEyebrow: 'BLACK JEAN FIT LAB',
  fitLabTitle: 'فیتِ دقیق خودتان را انتخاب کنید',
  fitProfiles: DEFAULT_FIT_PROFILES,
  whyEyebrow: 'WHY BLACK JEAN',
  whyTitle: 'شلواری که برای ماندگاری برش خورده است',
  craftPillars: DEFAULT_CRAFT_PILLARS,
  pantsSizeRows: DEFAULT_PANTS_SIZE_ROWS,
  enamad: DEFAULT_ENAMAD_CONFIG,
  productPaymentBadge: 'روش‌های پرداخت',
  productSizeGuideLabel: 'راهنمای سایز شلوار',
  productAddToCartLabel: 'افزودن به سبد خرید',
  productFabricHeading: 'جنس پارچه و گرماژ',
  productSpecsHeading: 'مشخصات برش و دوخت',
  productRelatedEyebrow: 'COMPLETE YOUR ROTATION',
  productRelatedTitle: 'سایر شلوارهای پیشنهادی',
  trackingEyebrow: 'ORDER STATUS',
  trackingTitle: 'پیگیری سفارش',
  aboutEyebrow: 'ABOUT BLACK JEAN',
  footerContactTitle: 'ارتباط با بلک جین',
  footerPoliciesTitle: 'راهنمای خرید و تعویض',
  footerQuickLinksTitle: 'دسترسی سریع',
  footerCopyrightNote: 'تمامی حقوق برای پوشاک بلک جین محفوظ است.',
};

export const DEFAULT_CATEGORIES: Category[] = [
  { slug: 'jeans', nameFa: 'جین راسته و سلوج', descriptionFa: 'شلوارهای جین کلاسیک و سلوج مردانه', sortOrder: 1 },
  { slug: 'mom-fit', nameFa: 'جین مام فیت', descriptionFa: 'شلوارهای مام فیت مردانه فاق‌بلند و مخروطی', sortOrder: 2 },
  { slug: 'baggy', nameFa: 'جین بگ و واید لگ', descriptionFa: 'شلوارهای جین آزاد و استریت‌استایل مردانه', sortOrder: 3 },
  { slug: 'pants', nameFa: 'شلوار پارچه‌ای و رسمی', descriptionFa: 'شلوارهای فاستونی و خوش‌فرم مردانه', sortOrder: 4 },
  { slug: 'cargo', nameFa: 'شلوار کارگو و کتان', descriptionFa: 'شلوارهای کارگو و کتان روزمره مردانه', sortOrder: 5 },
  { slug: 'other', nameFa: 'سایر شلوارها', descriptionFa: 'سایر مدل‌های شلوار مردانه', sortOrder: 6 },
];

export const DEFAULT_DEMO_PRODUCTS: Product[] = [];

export const DEFAULT_COUPONS: Coupon[] = [];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'پوشاک بلک جین',
  storeTagline: 'فروشگاه تخصصی جین و شلوار مردانه',
  logoUrl: '',
  phone: '',
  whatsapp: '',
  address: '',
  city: '',
  workingHours: '',
  instagramUrl: '',
  telegramUrl: '',
  aboutText:
    'پوشاک بلک جین با تمرکز انحصاری بر طراحی، انتخاب پارچه و عرضه انواع شلوار جین، مام فیت، بگ، کارگو و پارچه‌ای مردانه، تجربه‌ای متفاوت از تن‌خور دقیق و ماندگار را ارائه می‌دهد.',
  shippingPolicy: '',
  returnPolicy: '',
  supportInfo: '',
  heroBanners: [
    {
      id: 'default-hero',
      title: 'تخصص ما، فقط شلوار و جین مردانه است',
      subtitle:
        'از دنیم سلوج سنگین، مام فیت و بگ شهری تا شلوارهای پارچه‌ای خوش‌فرم؛ دوخت دقیق و ایستایی بی‌نقص برای استایل روزمره و رسمی آقایان.',
      ctaText: 'مشاهده کلکسیون شلوارها',
      targetView: 'catalog',
      imageUrl: '/src/assets/images/hero_black_denim_1797467183601.jpg',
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
