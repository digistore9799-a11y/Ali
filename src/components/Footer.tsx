import { Clock, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import type { StoreSettings } from '../types/store.ts';
import { DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import { sanitizeUrl } from '../lib/persian.ts';
import type { AppView } from './Header.tsx';

interface FooterProps {
  storeSettings: StoreSettings;
  onNavigate: (view: AppView) => void;
}

export default function Footer({ storeSettings, onNavigate }: FooterProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(storeSettings.siteTexts || {}) };
  return (
    <footer className="bg-[#0D0D0F] border-t border-[#F3EFE6]/10 text-[#C8C2B6]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand & About */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#F3EFE6]">{storeSettings.storeName}</h2>
          <p className="text-sm leading-relaxed text-[#B8B2A6]">{storeSettings.aboutText}</p>
          <div className="flex items-center gap-4 pt-1 text-xs">
            <a
              href={sanitizeUrl(storeSettings.instagramUrl)}
              target="_blank"
              rel="noreferrer"
              className="text-[#C9A96E] hover:text-[#D8BC88] underline-offset-4 hover:underline"
            >
              اینستاگرام
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={sanitizeUrl(storeSettings.telegramUrl)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#C9A96E] hover:text-[#D8BC88] underline-offset-4 hover:underline"
            >
              <Send className="w-3 h-3" />
              تلگرام
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={sanitizeUrl(storeSettings.whatsapp)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#C9A96E] hover:text-[#D8BC88] underline-offset-4 hover:underline"
            >
              <MessageCircle className="w-3 h-3" />
              واتساپ
            </a>
          </div>
        </div>

        {/* Contact & Physical Store */}
        <div className="space-y-3 text-sm">
          <h3 className="text-sm font-semibold text-[#F3EFE6]">{texts.footerContactTitle}</h3>
          <div className="space-y-2.5 text-xs text-[#B8B2A6] leading-relaxed">
            <div className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
              <span>{storeSettings.phone}</span>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
              <span>
                {storeSettings.city} — {storeSettings.address}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
              <span>{storeSettings.workingHours}</span>
            </div>
          </div>
        </div>

        {/* Policies */}
        <div className="space-y-3 text-sm">
          <h3 className="text-sm font-semibold text-[#F3EFE6]">{texts.footerPoliciesTitle}</h3>
          <p className="text-xs text-[#B8B2A6] leading-relaxed">{storeSettings.shippingPolicy}</p>
          <p className="text-xs text-[#B8B2A6] leading-relaxed">{storeSettings.returnPolicy}</p>
        </div>

        {/* Navigation */}
        <div className="space-y-3 text-sm">
          <h3 className="text-sm font-semibold text-[#F3EFE6]">{texts.footerQuickLinksTitle}</h3>
          <ul className="space-y-2 text-xs">
            <li>
              <button
                onClick={() => onNavigate('home')}
                className="hover:text-[#F3EFE6] transition-colors cursor-pointer"
              >
                صفحه اصلی فروشگاه
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('catalog')}
                className="hover:text-[#F3EFE6] transition-colors cursor-pointer"
              >
                کاتالوگ کامل پوشاک
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('track')}
                className="hover:text-[#F3EFE6] transition-colors cursor-pointer"
              >
                پیگیری و سوابق سفارش
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('about')}
                className="hover:text-[#F3EFE6] transition-colors cursor-pointer"
              >
                درباره آتلیه و پشتیبانی
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('admin')}
                className="text-[#C9A96E] hover:text-[#D8BC88] transition-colors cursor-pointer"
              >
                ورود به پنل مدیریت
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#F3EFE6]/8 py-5 px-4 sm:px-6 text-center text-xs text-[#8E897E]">
        © {new Date().getFullYear()} {storeSettings.storeName} — {texts.footerCopyrightNote}
      </div>
    </footer>
  );
}
