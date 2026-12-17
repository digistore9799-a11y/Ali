import { useState } from 'react';
import { Heart, Menu, ShoppingBag, X } from 'lucide-react';
import type { StoreSettings } from '../types/store.ts';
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

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'صفحه اصلی' },
    { id: 'catalog', label: 'شلوار و جین' },
    { id: 'track', label: 'پیگیری سفارش' },
    { id: 'about', label: 'درباره بلک جین' },
    { id: 'admin', label: 'پنل مدیریت' },
  ];

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#111113]/88 backdrop-blur-md border-b border-[#F3EFE6]/10">
      {/* Strict 3-Zone Top Bar */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-Line Brand Title */}
        <button
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-lg sm:text-xl font-bold tracking-tight text-[#F3EFE6] hover:text-[#C9A96E] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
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
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#C8C2B6]"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`relative py-2 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#F3EFE6]' : 'hover:text-[#F3EFE6]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 h-[1.5px] bg-[#C9A96E] transition-transform duration-200 ease-atelier origin-center ${
                    active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Wishlist + Primary Cart CTA + Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onOpenWishlist}
            aria-label="علاقه‌مندی‌ها"
            title="لیست علاقه‌مندی‌ها"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#18181C] hover:bg-[#222228] text-[#F3EFE6] border border-[#F3EFE6]/12 text-xs transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Heart className={`w-3.5 h-3.5 ${wishlistCount > 0 ? 'fill-[#C9A96E] text-[#C9A96E]' : 'text-[#C9A96E]'}`} />
            <span className="font-numeric tabular-nums">{toPersianDigits(wishlistCount)}</span>
          </button>

          <button
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>سبد خرید</span>
            <span className="font-numeric tabular-nums">({toPersianDigits(cartCount)})</span>
          </button>

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="باز کردن منو"
            className="lg:hidden p-2.5 rounded-lg bg-[#18181C] text-[#F3EFE6] border border-[#F3EFE6]/12 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#F3EFE6]/10 bg-[#141418] px-4 py-4 space-y-1.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`block w-full text-right px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeView === item.id
                  ? 'bg-[#C9A96E]/15 text-[#C9A96E]'
                  : 'text-[#F3EFE6] hover:bg-[#1E1E24]'
              }`}
            >
              {item.label}
            </button>
          ))}
          {(storeSettings.phone || storeSettings.workingHours) && (
            <div className="pt-3 mt-2 border-t border-[#F3EFE6]/10 text-xs text-[#B8B2A6] flex flex-wrap gap-x-4 gap-y-1">
              {storeSettings.phone && <span>تلفن: {storeSettings.phone}</span>}
              {storeSettings.workingHours && <span>ساعات کاری: {storeSettings.workingHours}</span>}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
