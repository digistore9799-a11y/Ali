import { useState } from 'react';
import { Heart, Menu, Phone, ShoppingBag, X } from 'lucide-react';
import type { StoreSettings } from '../types/store.ts';
import { DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import { toPersianDigits } from '../lib/persian.ts';

export type AppView = 'home' | 'catalog' | 'product' | 'track' | 'about' | 'admin';

interface HeaderProps {
  storeSettings: StoreSettings;
  activeView: AppView;
  cartCount: number;
  wishlistCount: number;
  onNavigate: (view: AppView) => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
}

export default function Header({
  storeSettings,
  activeView,
  cartCount,
  wishlistCount,
  onNavigate,
  onOpenCart,
  onOpenWishlist,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const texts = { ...DEFAULT_SITE_TEXTS, ...(storeSettings.siteTexts || {}) };

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'صفحه اصلی' },
    { id: 'catalog', label: 'محصولات' },
    { id: 'track', label: 'پیگیری سفارش' },
    { id: 'about', label: 'اطلاعات فروشگاه' },
    { id: 'admin', label: 'پنل مدیریت' },
  ];

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#111113]/95 border-b border-[#F3EFE6]/10">
      {/* Slim Store Info Strip */}
      <div className="hidden md:flex items-center justify-between max-w-[1360px] mx-auto px-6 h-8 text-[11px] text-[#B8B2A6] border-b border-[#F3EFE6]/6">
        <div className="flex items-center gap-4 truncate">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Phone className="w-3 h-3 text-[#C9A96E]" />
            {storeSettings.phone}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{storeSettings.city}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{storeSettings.workingHours}</span>
        </div>
        <button
          onClick={() => handleNav('about')}
          className="text-[#C9A96E] hover:text-[#D8BC88] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {texts.headerSupportCta}
        </button>
      </div>

      {/* Strict 3-Zone Top Bar */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Title */}
        <button
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-lg sm:text-xl font-bold tracking-tight text-[#F3EFE6] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {storeSettings.logoUrl ? (
            <img
              src={storeSettings.logoUrl}
              alt={storeSettings.storeName}
              referrerPolicy="no-referrer"
              className="h-8 w-auto object-contain"
            />
          ) : null}
          <span>{storeSettings.storeName}</span>
        </button>

        {/* Zone 2: Single-Line Nav Links */}
        <nav
          aria-label="منوی اصلی"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#C8C2B6]"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b ${
                  active
                    ? 'text-[#F3EFE6] border-[#C9A96E]'
                    : 'border-transparent hover:text-[#F3EFE6]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Wishlist + Cart CTA + Mobile Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenWishlist}
            aria-label="علاقه‌مندی‌ها"
            title="لیست علاقه‌مندی‌ها"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1B1B20] hover:bg-[#24242B] text-[#F3EFE6] border border-[#F3EFE6]/12 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5 text-[#C9A96E]" />
            <span className="font-numeric tabular-nums">{toPersianDigits(wishlistCount)}</span>
          </button>

          <button
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>سبد خرید</span>
            <span className="font-numeric tabular-nums">({toPersianDigits(cartCount)})</span>
          </button>

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="باز کردن منو"
            className="lg:hidden p-2.5 rounded-lg bg-[#1B1B20] text-[#F3EFE6] border border-[#F3EFE6]/12 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#F3EFE6]/10 bg-[#141418] px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`block w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                activeView === item.id
                  ? 'bg-[#C9A96E]/15 text-[#C9A96E]'
                  : 'text-[#F3EFE6] hover:bg-[#1E1E24]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#F3EFE6]/10 text-xs text-[#B8B2A6] space-y-1">
            <div>تلفن: {storeSettings.phone}</div>
            <div>ساعات کاری: {storeSettings.workingHours}</div>
          </div>
        </div>
      )}
    </header>
  );
}
