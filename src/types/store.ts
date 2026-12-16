export type CategorySlug =
  | 'tshirts'
  | 'jeans'
  | 'pants'
  | 'shirts'
  | 'hoodies'
  | 'other'
  | string;

export interface Category {
  slug: CategorySlug;
  nameFa: string;
  descriptionFa: string;
  sortOrder: number;
}

export interface ProductColor {
  nameFa: string;
  hex: string;
  imageUrl?: string;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export type TripoSRStatus =
  | 'none'
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'manual_glb';

export interface TripoSRViews {
  front?: string;
  back?: string;
  left?: string;
  right?: string;
}

export type GarmentArchetype =
  | 'tshirt'
  | 'jeans'
  | 'pants'
  | 'shirt'
  | 'hoodie'
  | 'coat';

export interface Product {
  id: string;
  slug: string;
  nameFa: string;
  descriptionFa: string;
  categorySlug: CategorySlug;
  archetype?: GarmentArchetype;
  priceToman: number;
  discountPriceToman: number | null;
  fabricInfo: string;
  specifications: ProductSpec[];
  colors: ProductColor[];
  sizes: string[];
  stockQuantity: number;
  images: string[];
  modelGlbUrl: string;
  triposrStatus: TripoSRStatus;
  triposrViews: TripoSRViews;
  isDemo: boolean;
  isFeatured: boolean;
  createdAt: string;
}

export interface HeroBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaText: string;
  targetView: 'showroom' | 'catalog';
  imageUrl?: string;
  active: boolean;
}

export interface PaymentMethodConfig {
  enabled: boolean;
  title: string;
  description: string;
  bankDetails?: string;
}

export interface SiteTexts {
  headerSupportCta?: string;
  heroSecondaryCta: string;
  feature1Title: string;
  feature1Desc: string;
  feature2Title: string;
  feature2Desc: string;
  feature3Title: string;
  feature3Desc: string;
  lookbookEyebrow: string;
  lookbookTitle: string;
  lookbookCta: string;
  lookbookHighlightLabel: string;
  lookbookHighlightCta: string;
  catalogEyebrow: string;
  catalogTitle: string;
  productPaymentBadge: string;
  productSizeGuideLabel: string;
  productAddToCartLabel: string;
  productFabricHeading: string;
  productSpecsHeading: string;
  productRelatedEyebrow: string;
  productRelatedTitle: string;
  trackingEyebrow?: string;
  trackingTitle?: string;
  aboutEyebrow: string;
  footerContactTitle?: string;
  footerPoliciesTitle?: string;
  footerQuickLinksTitle?: string;
  footerCopyrightNote: string;
}

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  workingHours: string;
  instagramUrl: string;
  telegramUrl: string;
  aboutText: string;
  shippingPolicy: string;
  returnPolicy: string;
  supportInfo: string;
  heroBanners: HeroBanner[];
  paymentMethods: {
    cod: PaymentMethodConfig;
    bank_transfer: PaymentMethodConfig;
  };
  siteTexts?: SiteTexts;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'bank_transfer';

export interface OrderItem {
  productId: string;
  productName: string;
  productImage: string;
  colorName: string;
  colorHex: string;
  size: string;
  quantity: number;
  unitPriceToman: number;
}

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  city: string;
  deliveryAddress: string;
  postalCode: string;
  trackingPostalCode?: string;
  paymentMethod: PaymentMethod;
  paymentNote: string;
  receiptImageUrl?: string;
  discountCode?: string;
  discountAmountToman?: number;
  status: OrderStatus;
  items: OrderItem[];
  totalToman: number;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  percent: number;
  minOrderToman: number;
  active: boolean;
  createdAt: string;
}

export interface CartItem {
  key: string;
  product: Product;
  color: ProductColor;
  size: string;
  quantity: number;
}

export interface CustomerSummary {
  customerPhone: string;
  customerName: string;
  city: string;
  ordersCount: number;
  totalSpentToman: number;
  lastOrderAt: string;
}

export interface DatabasePayload {
  storeSettings: StoreSettings;
  categories: Category[];
  products: Product[];
  orders: Order[];
  coupons?: Coupon[];
}
