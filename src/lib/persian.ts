import type { OrderStatus } from '../types/store.ts';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatToman(amount: number): string {
  const formatted = new Intl.NumberFormat('fa-IR').format(Math.max(0, Math.round(amount)));
  return `${formatted} تومان`;
}

export function calcDiscountPercent(price: number, discountPrice: number | null): number {
  if (!discountPrice || discountPrice >= price || price <= 0) return 0;
  return Math.round(((price - discountPrice) / price) * 100);
}

export function formatPersianDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'در انتظار تایید',
  confirmed: 'تایید شده',
  preparing: 'در حال آماده‌سازی',
  shipped: 'در حال ارسال',
  delivered: 'تحویل شده',
  cancelled: 'لغو شده',
};

export const ORDER_STATUS_STEPS: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
];

export function sanitizeUrl(url: string | undefined): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./')
  ) {
    return trimmed;
  }
  return '#';
}

export function resolveAssetUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) {
    const base = import.meta.env.BASE_URL || '/';
    return base === './' ? `.${trimmed}` : `${base.replace(/\/$/, '')}${trimmed}`;
  }
  return trimmed;
}

export function normalizeWhatsAppUrl(value: string | undefined): string {
  if (!value) return '#';
  const trimmed = value.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return '#';
  if (digits.startsWith('09') && digits.length === 11) {
    return `https://wa.me/98${digits.slice(1)}`;
  }
  if (digits.startsWith('00')) {
    return `https://wa.me/${digits.slice(2)}`;
  }
  return `https://wa.me/${digits}`;
}


