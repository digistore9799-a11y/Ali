import { Clock, Headphones, MapPin, MessageCircle, Phone, RotateCcw, Send, Truck } from 'lucide-react';
import type { StoreSettings } from '../types/store.ts';
import { DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import { sanitizeUrl } from '../lib/persian.ts';

interface StoreInfoViewProps {
  storeSettings: StoreSettings;
}

export default function StoreInfoView({ storeSettings }: StoreInfoViewProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(storeSettings.siteTexts || {}) };
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="max-w-2xl">
        <p className="text-xs text-[#C9A96E] mb-2">{texts.aboutEyebrow}</p>
        <h1 className="text-3xl font-bold text-[#F3EFE6] mb-3">{storeSettings.storeName}</h1>
        <p className="text-sm text-[#C8C2B6] leading-relaxed">{storeSettings.aboutText}</p>
      </div>

      {/* Contact & Location Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-2">
          <Phone className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-sm font-semibold text-[#F3EFE6]">تلفن اصلی</h2>
          <p className="text-xs text-[#C8C2B6] leading-relaxed">{storeSettings.phone}</p>
        </div>

        <div className="p-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-2">
          <MessageCircle className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-sm font-semibold text-[#F3EFE6]">واتساپ و شبکه‌های اجتماعی</h2>
          <div className="flex flex-wrap gap-3 text-xs pt-1">
            <a
              href={sanitizeUrl(storeSettings.whatsapp)}
              target="_blank"
              rel="noreferrer"
              className="text-[#C9A96E] hover:underline"
            >
              واتساپ
            </a>
            <a
              href={sanitizeUrl(storeSettings.instagramUrl)}
              target="_blank"
              rel="noreferrer"
              className="text-[#C9A96E] hover:underline"
            >
              اینستاگرام
            </a>
            <a
              href={sanitizeUrl(storeSettings.telegramUrl)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#C9A96E] hover:underline"
            >
              <Send className="w-3 h-3" />
              تلگرام
            </a>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-2">
          <MapPin className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-sm font-semibold text-[#F3EFE6]">نشانی بوتیک حضوری</h2>
          <p className="text-xs text-[#C8C2B6] leading-relaxed">
            {storeSettings.city} — {storeSettings.address}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-2">
          <Clock className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-sm font-semibold text-[#F3EFE6]">ساعات کاری</h2>
          <p className="text-xs text-[#C8C2B6] leading-relaxed">{storeSettings.workingHours}</p>
        </div>
      </div>

      {/* Policies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-3">
          <Truck className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-base font-semibold text-[#F3EFE6]">سیاست ارسال سفارش‌ها</h2>
          <p className="text-xs text-[#B8B2A6] leading-relaxed">{storeSettings.shippingPolicy}</p>
        </div>

        <div className="p-6 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-3">
          <RotateCcw className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-base font-semibold text-[#F3EFE6]">قوانین بازگشت و تعویض</h2>
          <p className="text-xs text-[#B8B2A6] leading-relaxed">{storeSettings.returnPolicy}</p>
        </div>

        <div className="p-6 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 space-y-3">
          <Headphones className="w-5 h-5 text-[#C9A96E]" />
          <h2 className="text-base font-semibold text-[#F3EFE6]">پشتیبانی مشتریان</h2>
          <p className="text-xs text-[#B8B2A6] leading-relaxed">{storeSettings.supportInfo}</p>
        </div>
      </div>
    </div>
  );
}
