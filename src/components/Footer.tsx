import { Clock, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import type { StoreSettings } from '../types/store.ts';
import { DEFAULT_ENAMAD_CONFIG, DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import { normalizeWhatsAppUrl, sanitizeUrl } from '../lib/persian.ts';
import type { AppView } from './Header.tsx';

interface FooterProps {
  storeSettings: StoreSettings;
  onNavigate: (view: AppView) => void;
}

export default function Footer({ storeSettings, onNavigate }: FooterProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(storeSettings.siteTexts || {}) };
  const enamad = { ...DEFAULT_ENAMAD_CONFIG, ...(texts.enamad || {}) };
  const starCount = Math.min(5, Math.max(1, Number(enamad.stars ?? 1)));
  const locationText = [storeSettings.city, storeSettings.address].filter(Boolean).join(' — ');
  const hasSocials = Boolean(
    storeSettings.instagramUrl || storeSettings.telegramUrl || storeSettings.whatsapp,
  );

  const rawVerifyUrl =
    enamad.verifyUrl?.trim() ||
    (enamad.enamadId?.trim() && enamad.enamadCode?.trim()
      ? `https://trustseal.enamad.ir/?id=${encodeURIComponent(enamad.enamadId.trim())}&Code=${encodeURIComponent(enamad.enamadCode.trim())}`
      : '');
  const safeVerifyUrl = rawVerifyUrl ? sanitizeUrl(rawVerifyUrl) : '';
  const hasVerifyLink = Boolean(safeVerifyUrl && safeVerifyUrl !== '#');

  const rawImageUrl =
    enamad.imageUrl?.trim() ||
    (enamad.enamadId?.trim() && enamad.enamadCode?.trim()
      ? `https://trustseal.enamad.ir/logo.aspx?id=${encodeURIComponent(enamad.enamadId.trim())}&Code=${encodeURIComponent(enamad.enamadCode.trim())}`
      : '');
  const safeImageUrl = rawImageUrl ? sanitizeUrl(rawImageUrl) : '';
  const hasCustomImage = Boolean(safeImageUrl && safeImageUrl !== '#');

  const sealContent = (
    <div className="group w-[124px] rounded-lg bg-white border border-[#E6E1D5] hover:border-[#C9A96E] shadow-sm transition-all p-2.5 flex flex-col items-center text-center gap-1">
      {hasCustomImage ? (
        <div className="w-16 h-16 flex items-center justify-center overflow-hidden">
          <img
            src={safeImageUrl}
            alt={enamad.title || 'نماد اعتماد الکترونیکی'}
            referrerPolicy="origin"
            className="w-full h-full object-contain"
          />
        </div>
      ) : (
        <>
          <svg
            viewBox="0 0 180 112"
            className="w-20 h-12"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M22 98 C46 74, 108 54, 106 25 C105 14, 92 10, 81 18 C65 30, 56 64, 66 86 C74 102, 96 98, 113 76 C121 66, 128 58, 136 53"
              stroke="#0E4B8A"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M112 77 C118 68, 125 60, 135 53 L126 67 C120 73, 115 76, 112 77 Z"
              fill="#0E4B8A"
            />
            <rect
              x="144"
              y="42"
              width="16"
              height="16"
              rx="3"
              transform="rotate(42 152 50)"
              fill="#0E4B8A"
            />
          </svg>

          <div
            dir="ltr"
            className="text-xs font-extrabold tracking-tight text-[#111113] leading-none font-sans"
          >
            {enamad.title || 'eNAMAD.ir'}
          </div>

          <div dir="ltr" className="flex items-center justify-center gap-0.5">
            {[1, 2, 3, 4, 5].map((idx) => {
              const active = idx <= starCount;
              return (
                <svg
                  key={idx}
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                >
                  <path
                    d="M12 2.4L14.85 8.18L21.23 9.11L16.61 13.61L17.7 19.96L12 16.96L6.3 19.96L7.39 13.61L2.77 9.11L9.15 8.18L12 2.4Z"
                    fill={active ? '#F59E0B' : '#B0B2B8'}
                    stroke={active ? '#EA8C00' : '#9FA2A9'}
                    strokeWidth="0.8"
                    strokeLinejoin="round"
                  />
                  {active && (
                    <path
                      d="M12 7.2L13.15 9.55L15.75 9.93L13.87 11.76L14.31 14.34L12 13.12L9.69 14.34L10.13 11.76L8.25 9.93L10.85 9.55L12 7.2Z"
                      fill="#FDE047"
                    />
                  )}
                </svg>
              );
            })}
          </div>
        </>
      )}

      {enamad.subtitle && (
        <p className="text-[9.5px] font-bold text-[#0E4B8A] leading-tight">
          {enamad.subtitle}
        </p>
      )}
    </div>
  );

  return (
    <footer className="bg-[#0D0D0F] border-t border-[#F3EFE6]/10 text-[#C8C2B6]">
      <div
        className={`max-w-[1360px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 ${
          enamad.enabled !== false ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
        } gap-8 lg:gap-10`}
      >
        {/* Brand & About */}
        <div className="space-y-4">
          <div className="space-y-1">
            <p className="font-editorial text-xs tracking-[0.2em] text-[#C9A96E]">BLACK JEAN</p>
            <h2 className="text-xl font-bold text-[#F3EFE6]">{storeSettings.storeName}</h2>
          </div>
          <p className="text-sm leading-relaxed text-[#B8B2A6]">{storeSettings.aboutText}</p>
          {hasSocials && (
            <div className="flex items-center gap-4 pt-1 text-xs">
              {storeSettings.instagramUrl && (
                <a
                  href={sanitizeUrl(storeSettings.instagramUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#C9A96E] hover:text-[#D8BC88] underline-offset-4 hover:underline"
                >
                  اینستاگرام
                </a>
              )}
              {storeSettings.telegramUrl && (
                <>
                  {storeSettings.instagramUrl && <span aria-hidden="true">·</span>}
                  <a
                    href={sanitizeUrl(storeSettings.telegramUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#C9A96E] hover:text-[#D8BC88] underline-offset-4 hover:underline"
                  >
                    <Send className="w-3 h-3" />
                    تلگرام
                  </a>
                </>
              )}
              {storeSettings.whatsapp && (
                <>
                  {(storeSettings.instagramUrl || storeSettings.telegramUrl) && (
                    <span aria-hidden="true">·</span>
                  )}
                  <a
                    href={normalizeWhatsAppUrl(storeSettings.whatsapp)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#C9A96E] hover:text-[#D8BC88] underline-offset-4 hover:underline"
                  >
                    <MessageCircle className="w-3 h-3" />
                    واتساپ
                  </a>
                </>
              )}
            </div>
          )}
        </div>

        {/* Contact & Physical Store */}
        <div className="space-y-3 text-sm">
          <h3 className="text-sm font-semibold text-[#F3EFE6]">{texts.footerContactTitle}</h3>
          <div className="space-y-2.5 text-xs text-[#B8B2A6] leading-relaxed">
            {storeSettings.phone && (
              <div className="flex items-start gap-2">
                <Phone className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
                <span>{storeSettings.phone}</span>
              </div>
            )}
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
              <span>{locationText || 'ارسال سراسری از مجموعه پوشاک بلک جین'}</span>
            </div>
            {storeSettings.workingHours && (
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#C9A96E] shrink-0 mt-0.5" />
                <span>{storeSettings.workingHours}</span>
              </div>
            )}
          </div>
        </div>

        {/* Policies */}
        <div className="space-y-3 text-sm">
          <h3 className="text-sm font-semibold text-[#F3EFE6]">{texts.footerPoliciesTitle}</h3>
          <p className="text-xs text-[#B8B2A6] leading-relaxed">
            {storeSettings.shippingPolicy || 'ارسال سفارش‌ها با بسته‌بندی اختصاصی بلک جین و کد رهگیری پستی انجام می‌شود.'}
          </p>
          <p className="text-xs text-[#B8B2A6] leading-relaxed">
            {storeSettings.returnPolicy || 'امکان هماهنگی تعویض سایز شلوار در صورت حفظ شرایط اولیه محصول فراهم است.'}
          </p>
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
                کاتالوگ کامل شلوار و جین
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
                درباره بلک جین و پشتیبانی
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

        {/* eNAMAD Trust Seal */}
        {enamad.enabled !== false && (
          <div className="space-y-3 text-sm">
            <h3 className="text-sm font-semibold text-[#F3EFE6]">نماد اعتماد و مجوزها</h3>
            {hasVerifyLink ? (
              <a
                href={safeVerifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="origin"
                className="inline-block"
              >
                {sealContent}
              </a>
            ) : (
              sealContent
            )}
          </div>
        )}
      </div>

      <div className="border-t border-[#F3EFE6]/8 py-5 px-4 sm:px-6 text-center text-xs text-[#8E897E]">
        © {new Date().getFullYear()} {storeSettings.storeName} — {texts.footerCopyrightNote}
      </div>
    </footer>
  );
}
