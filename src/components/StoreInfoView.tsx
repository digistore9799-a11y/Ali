import { Clock, Headphones, MapPin, MessageCircle, Phone, RotateCcw, Send, Truck } from 'lucide-react';
import type { StoreSettings } from '../types/store.ts';
import { DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import { normalizeWhatsAppUrl, sanitizeUrl } from '../lib/persian.ts';

interface StoreInfoViewProps {
  storeSettings: StoreSettings;
}

export default function StoreInfoView({ storeSettings }: StoreInfoViewProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(storeSettings.siteTexts || {}) };
  const whatsappHref = normalizeWhatsAppUrl(storeSettings.whatsapp);
  const instagramHref = sanitizeUrl(storeSettings.instagramUrl);
  const telegramHref = sanitizeUrl(storeSettings.telegramUrl);
  const hasAnySocial = whatsappHref !== '#' || instagramHref !== '#' || telegramHref !== '#';
  const cleanPhoneHref = storeSettings.phone ? `tel:${storeSettings.phone.replace(/[^\d+]/g, '')}` : '';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="max-w-2xl">
        <p className="font-editorial text-xs tracking-[0.2em] text-[#C9A96E] mb-2">
          {texts.aboutEyebrow || 'ABOUT BLACK JEAN'}
        </p>
        <h1 className="text-3xl font-bold text-[#F3EFE6] mb-3">{storeSettings.storeName}</h1>
        <p className="text-sm text-[#C8C2B6] leading-relaxed whitespace-pre-line">
          {storeSettings.aboutText}
        </p>
      </div>

      {/* Contact & Location Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-2">
          <Phone className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-sm font-semibold text-[#F3EFE6]">تلفن اصلی</h2>
          {storeSettings.phone ? (
            <a
              href={cleanPhoneHref}
              dir="ltr"
              className="inline-block text-xs text-[#C8C2B6] hover:text-[#C9A96E] transition-colors leading-relaxed"
            >
              {storeSettings.phone}
            </a>
          ) : (
            <p className="text-xs text-[#9E988C]">شماره تماس ثبت نشده است.</p>
          )}
        </div>

        <div className="p-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-2">
          <MessageCircle className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-sm font-semibold text-[#F3EFE6]">واتساپ و شبکه‌های اجتماعی</h2>
          {hasAnySocial ? (
            <div className="flex flex-wrap gap-3 text-xs pt-1">
              {whatsappHref !== '#' && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#C9A96E] hover:underline"
                >
                  واتساپ
                </a>
              )}
              {instagramHref !== '#' && (
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#C9A96E] hover:underline"
                >
                  اینستاگرام
                </a>
              )}
              {telegramHref !== '#' && (
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#C9A96E] hover:underline"
                >
                  <Send className="w-3 h-3" />
                  تلگرام
                </a>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#9E988C]">راه ارتباطی ثبت نشده است.</p>
          )}
        </div>

        <div className="p-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-2">
          <MapPin className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-sm font-semibold text-[#F3EFE6]">نشانی فروشگاه</h2>
          <p className="text-xs text-[#C8C2B6] leading-relaxed">
            {[storeSettings.city, storeSettings.address].filter(Boolean).join(' — ') ||
              'ارسال سراسری از مجموعه پوشاک بلک جین'}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-2">
          <Clock className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-sm font-semibold text-[#F3EFE6]">ساعات کاری</h2>
          <p className="text-xs text-[#C8C2B6] leading-relaxed">
            {storeSettings.workingHours || 'همه‌روزه پاسخگوی سفارش‌های آنلاین هستیم.'}
          </p>
        </div>
      </div>

      {/* Policies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-3">
          <Truck className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-base font-semibold text-[#F3EFE6]">سیاست ارسال سفارش‌ها</h2>
          <p className="text-xs text-[#B8B2A6] leading-relaxed whitespace-pre-line">
            {storeSettings.shippingPolicy}
          </p>
        </div>

        <div className="p-6 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-3">
          <RotateCcw className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-base font-semibold text-[#F3EFE6]">قوانین بازگشت و تعویض</h2>
          <p className="text-xs text-[#B8B2A6] leading-relaxed whitespace-pre-line">
            {storeSettings.returnPolicy}
          </p>
        </div>

        <div className="p-6 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-3">
          <Headphones className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-base font-semibold text-[#F3EFE6]">پشتیبانی مشتریان</h2>
          <p className="text-xs text-[#B8B2A6] leading-relaxed whitespace-pre-line">
            {storeSettings.supportInfo}
          </p>
        </div>
      </div>
    </div>
  );
}
