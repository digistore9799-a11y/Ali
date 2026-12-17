import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CartItem, Order, PaymentMethod, StoreSettings } from '../types/store.ts';
import { ORDER_STATUS_LABELS, formatToman, sanitizeUrl, toPersianDigits } from '../lib/persian.ts';
import { submitOrder, uploadReceiptImage, validateCouponCode } from '../lib/api.ts';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  storeSettings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (key: string, qty: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onOrderSuccess: (order: Order) => void;
}

export default function CartDrawer({
  open,
  items,
  storeSettings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderSuccess,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'receipt'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [city, setCity] = useState('تهران');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    storeSettings.paymentMethods.cod.enabled ? 'cod' : 'bank_transfer',
  );
  const [paymentNote, setPaymentNote] = useState('');

  // Bank Transfer Receipt Upload State
  const [receiptImageUrl, setReceiptImageUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  // Coupon / Discount Code State
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    percent: number;
    discountAmountToman: number;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) =>
      sum + (item.product.discountPriceToman ?? item.product.priceToman) * item.quantity,
    0,
  );
  const discountAmount = appliedCoupon
    ? Math.round((subtotal * appliedCoupon.percent) / 100)
    : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount);

  const handleApplyCoupon = async () => {
    setCouponError(null);
    if (!couponInput.trim()) return;
    setValidatingCoupon(true);
    try {
      const res = await validateCouponCode(couponInput, subtotal);
      setAppliedCoupon(res);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'کد تخفیف نامعتبر است');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleReceiptSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploadingReceipt(true);
    try {
      const url = await uploadReceiptImage(file);
      setReceiptImageUrl(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در آپلود تصویر فیش');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const order = await submitOrder({
        customerName,
        customerPhone,
        city,
        deliveryAddress,
        postalCode,
        paymentMethod,
        paymentNote,
        receiptImageUrl: paymentMethod === 'bank_transfer' ? receiptImageUrl : undefined,
        discountCode: appliedCoupon?.code,
        items: items.map((i) => ({
          productId: i.product.id,
          productName: i.product.nameFa,
          productImage: i.product.images[0] || '',
          colorName: i.color.nameFa,
          colorHex: i.color.hex,
          size: i.size,
          quantity: i.quantity,
          unitPriceToman: i.product.discountPriceToman ?? i.product.priceToman,
        })),
      });
      setConfirmedOrder(order);
      setAppliedCoupon(null);
      setCouponInput('');
      setReceiptImageUrl('');
      onClearCart();
      onOrderSuccess(order);
      setStep('receipt');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ثبت سفارش');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    if (step === 'receipt') setStep('cart');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70">
      <div className="w-full max-w-lg bg-[#141418] border-r border-[#F3EFE6]/12 h-full flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#F3EFE6]/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                onClick={() => setStep('cart')}
                aria-label="بازگشت به سبد"
                className="p-1.5 rounded-md hover:bg-[#222228] text-[#C8C2B6] cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-base font-bold text-[#F3EFE6]">
              {step === 'cart'
                ? 'سبد خرید شما'
                : step === 'checkout'
                  ? 'تکمیل اطلاعات ارسال و پرداخت'
                  : 'تاییدیه ثبت سفارش'}
            </h2>
          </div>
          <button
            onClick={resetAndClose}
            aria-label="بستن سبد خرید"
            className="p-2 rounded-lg hover:bg-[#222228] text-[#C8C2B6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-10 h-10 text-[#C9A96E] mb-3 opacity-80" />
                  <p className="text-sm font-medium text-[#F3EFE6] mb-1">سبد خرید شما خالی است</p>
                  <p className="text-xs text-[#B8B2A6]">
                    از کلکسیون، شلوار مورد نظر خود را انتخاب کنید.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => {
                    const price = item.product.discountPriceToman ?? item.product.priceToman;
                    return (
                      <div
                        key={item.key}
                        className="p-4 rounded-xl bg-[#1A1A20] border border-[#F3EFE6]/10 flex gap-4"
                      >
                        <div className="w-20 h-20 rounded-lg bg-[#111113] overflow-hidden shrink-0">
                          {item.product.images[0] ? (
                            <img
                              src={item.color.imageUrl || item.product.images[0]}
                              alt={item.product.nameFa}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : null}
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-semibold text-[#F3EFE6] truncate">
                              {item.product.nameFa}
                            </h3>
                            <button
                              onClick={() => onRemoveItem(item.key)}
                              aria-label="حذف از سبد"
                              className="text-[#8E897E] hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="text-xs text-[#B8B2A6]">
                            رنگ: {item.color.nameFa} · سایز: {item.size}
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <div className="inline-flex items-center rounded-md bg-[#131317] border border-[#F3EFE6]/10">
                              <button
                                onClick={() => onUpdateQty(item.key, item.quantity - 1)}
                                className="p-1.5 text-[#F3EFE6] hover:text-[#C9A96E] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs tabular-nums">
                                {toPersianDigits(item.quantity)}
                              </span>
                              <button
                                onClick={() => onUpdateQty(item.key, item.quantity + 1)}
                                className="p-1.5 text-[#F3EFE6] hover:text-[#C9A96E] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <span className="text-xs font-bold text-[#F3EFE6] tabular-nums">
                              {formatToman(price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs text-[#C8C2B6] mb-1.5">نام و نام خانوادگی *</label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثلاً: علیرضا محمدی"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1A1A20] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] focus:outline-none focus:border-[#C9A96E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1.5">شماره موبایل *</label>
                  <input
                    required
                    type="tel"
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="09120000000"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#1A1A20] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left focus:outline-none focus:border-[#C9A96E]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8C2B6] mb-1.5">شهر *</label>
                  <input
                    required
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#1A1A20] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] focus:outline-none focus:border-[#C9A96E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#C8C2B6] mb-1.5">نشانی کامل تحویل *</label>
                <textarea
                  required
                  rows={3}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="خیابان، کوچه، پلاک و واحد..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1A1A20] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] focus:outline-none focus:border-[#C9A96E]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#C8C2B6] mb-1.5">کد پستی (اختیاری)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1A1A20] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left focus:outline-none focus:border-[#C9A96E]"
                />
              </div>

              {/* Discount Coupon Box */}
              <div className="p-3.5 rounded-xl bg-[#1A1A20] border border-[#F3EFE6]/10 space-y-2">
                <label className="flex items-center gap-1.5 text-xs text-[#C9A96E]">
                  <Tag className="w-3.5 h-3.5" />
                  کد تخفیف (اختیاری)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="مثلاً: BJ10"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] text-left uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => void handleApplyCoupon()}
                    disabled={validatingCoupon}
                    className="px-4 py-2 rounded-lg bg-[#25252D] hover:bg-[#30303A] text-xs font-medium text-[#C9A96E] cursor-pointer"
                  >
                    {validatingCoupon ? '...' : 'اعمال کد'}
                  </button>
                </div>
                {couponError && <p className="text-[11px] text-red-400">{couponError}</p>}
                {appliedCoupon && (
                  <div className="flex items-center justify-between text-[11px] text-emerald-300">
                    <span>
                      کد {appliedCoupon.code} ({toPersianDigits(appliedCoupon.percent)}٪ تخفیف) اعمال شد
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                      }}
                      className="text-red-300 hover:underline cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-2 space-y-2.5">
                <label className="block text-xs font-semibold text-[#C9A96E]">روش پرداخت</label>

                {storeSettings.paymentMethods.cod.enabled && (
                  <label
                    className={`block p-3.5 rounded-xl border cursor-pointer ${
                      paymentMethod === 'cod'
                        ? 'border-[#C9A96E] bg-[#C9A96E]/10'
                        : 'border-[#F3EFE6]/12 bg-[#1A1A20]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'cod'}
                        onChange={() => setPaymentMethod('cod')}
                        className="accent-[#C9A96E]"
                      />
                      <span className="text-xs font-semibold text-[#F3EFE6]">
                        {storeSettings.paymentMethods.cod.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B8B2A6] mt-1.5 pr-6">
                      {storeSettings.paymentMethods.cod.description}
                    </p>
                  </label>
                )}

                {storeSettings.paymentMethods.bank_transfer.enabled && (
                  <div
                    className={`p-3.5 rounded-xl border ${
                      paymentMethod === 'bank_transfer'
                        ? 'border-[#C9A96E] bg-[#C9A96E]/10'
                        : 'border-[#F3EFE6]/12 bg-[#1A1A20]'
                    }`}
                  >
                    <label className="block cursor-pointer">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === 'bank_transfer'}
                          onChange={() => setPaymentMethod('bank_transfer')}
                          className="accent-[#C9A96E]"
                        />
                        <span className="text-xs font-semibold text-[#F3EFE6]">
                          {storeSettings.paymentMethods.bank_transfer.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#B8B2A6] mt-1.5 pr-6">
                        {storeSettings.paymentMethods.bank_transfer.description}
                      </p>
                    </label>

                    {paymentMethod === 'bank_transfer' && (
                      <div className="mt-3 mr-6 space-y-3">
                        {storeSettings.paymentMethods.bank_transfer.bankDetails && (
                          <div className="p-2.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/10 text-[11px] text-[#F3EFE6] leading-relaxed">
                            {storeSettings.paymentMethods.bank_transfer.bankDetails}
                          </div>
                        )}

                        {/* Bank Transfer Receipt Photo Upload */}
                        <div className="p-3 rounded-lg bg-[#111113] border border-dashed border-[#C9A96E]/45 space-y-2.5">
                          <div className="text-xs font-medium text-[#C9A96E]">
                            آپلود عکس فیش واریزی کارت به کارت
                          </div>
                          {receiptImageUrl ? (
                            <div className="flex items-center gap-3">
                              <img
                                src={sanitizeUrl(receiptImageUrl)}
                                alt="پیش‌نمایش فیش واریزی"
                                className="w-16 h-16 rounded-lg object-cover border border-[#F3EFE6]/20"
                              />
                              <div className="flex-1 text-[11px] text-emerald-300">
                                تصویر فیش با موفقیت بارگذاری شد.
                              </div>
                              <button
                                type="button"
                                onClick={() => setReceiptImageUrl('')}
                                className="text-[11px] text-red-400 hover:underline cursor-pointer"
                              >
                                حذف
                              </button>
                            </div>
                          ) : (
                            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#23232A] hover:bg-[#2C2C35] text-xs text-[#F3EFE6] cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-[#C9A96E]" />
                              {uploadingReceipt
                                ? 'در حال آپلود تصویر فیش...'
                                : 'انتخاب و ارسال عکس فیش'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handleReceiptSelect(e)}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!storeSettings.paymentMethods.cod.enabled &&
                  !storeSettings.paymentMethods.bank_transfer.enabled && (
                    <div className="p-3 rounded-lg bg-[#1A1A20] border border-[#C9A96E]/30 text-[11px] text-[#C8C2B6]">
                      روش‌های پرداخت در حال تکمیل هستند. می‌توانید از بخش «اطلاعات فروشگاه و سیاست‌ها» در پنل مدیریت، پرداخت در محل یا کارت به کارت را فعال کنید.
                    </div>
                  )}

                <p className="text-[11px] text-[#8E897E]">
                  توجه: این فروشگاه هرگز رمز کارت بانکی، CVV2 یا اطلاعات محرمانه بانکی شما را
                  دریافت و ذخیره نمی‌کند.
                </p>
              </div>

              <div>
                <label className="block text-xs text-[#C8C2B6] mb-1.5">
                  توضیحات سفارش یا شماره پیگیری واریز (اختیاری)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="مثلاً: ارسال در بازه عصر یا ۴ رقم آخر کارت مبدا"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1A1A20] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] focus:outline-none focus:border-[#C9A96E]"
                />
              </div>
            </form>
          )}

          {step === 'receipt' && confirmedOrder && (
            <div className="py-6 space-y-6 text-center">
              <CheckCircle2 className="w-12 h-12 text-[#C9A96E] mx-auto" />
              <div>
                <h3 className="text-xl font-bold text-[#F3EFE6] mb-2">
                  سفارش شما با موفقیت ثبت شد
                </h3>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-[#C9A96E]/15 border border-[#C9A96E]/40 text-xs font-semibold text-[#C9A96E] mb-3">
                  <Clock className="w-3.5 h-3.5" />
                  <span>سفارش {ORDER_STATUS_LABELS[confirmedOrder.status]} است</span>
                </div>
                <p className="text-xs text-[#B8B2A6]">
                  لطفاً کد پیگیری زیر را برای بررسی مراحل آماده‌سازی و دریافت کد مرسوله پستی نزد
                  خود نگه دارید.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#1A1A20] border border-[#C9A96E]/40 space-y-2">
                <div className="text-xs text-[#B8B2A6]">کد پیگیری سفارش</div>
                <div className="text-2xl font-numeric font-bold text-[#C9A96E] tracking-wider">
                  {confirmedOrder.orderCode}
                </div>
                <div className="text-xs text-[#F3EFE6] pt-2 tabular-nums">
                  مبلغ نهایی: {formatToman(confirmedOrder.totalToman)}
                </div>
              </div>

              <div className="text-right p-4 rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 text-xs space-y-1.5 text-[#C8C2B6]">
                <div>گیرنده: {confirmedOrder.customerName}</div>
                <div>تماس: {confirmedOrder.customerPhone}</div>
                <div>
                  نشانی: {confirmedOrder.city} — {confirmedOrder.deliveryAddress}
                </div>
                {confirmedOrder.receiptImageUrl && (
                  <div className="pt-2 flex items-center gap-2">
                    <span className="text-emerald-300">فیش واریزی ضمیمه شد:</span>
                    <a
                      href={sanitizeUrl(confirmedOrder.receiptImageUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#C9A96E] underline"
                    >
                      مشاهده تصویر
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'receipt' && items.length > 0 && (
          <div className="p-6 border-t border-[#F3EFE6]/10 bg-[#121215] space-y-3">
            {discountAmount > 0 && (
              <div className="flex items-center justify-between text-xs text-emerald-300">
                <span>تخفیف ({appliedCoupon?.code}):</span>
                <span className="tabular-nums">− {formatToman(discountAmount)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#B8B2A6]">مبلغ قابل پرداخت:</span>
              <span className="text-lg font-bold text-[#F3EFE6] tabular-nums">
                {formatToman(finalTotal)}
              </span>
            </div>

            {step === 'cart' ? (
              <button
                onClick={() => setStep('checkout')}
                className="w-full py-3.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] font-semibold text-sm transition-colors cursor-pointer"
              >
                ادامه و ثبت نهایی سفارش
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting || uploadingReceipt}
                className="w-full py-3.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] disabled:opacity-50 text-[#111113] font-semibold text-sm transition-colors cursor-pointer"
              >
                {submitting ? 'در حال ثبت سفارش...' : 'ثبت قطعی سفارش'}
              </button>
            )}
          </div>
        )}

        {step === 'receipt' && (
          <div className="p-6 border-t border-[#F3EFE6]/10 bg-[#121215]">
            <button
              onClick={resetAndClose}
              className="w-full py-3 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] font-semibold text-sm cursor-pointer"
            >
              بستن و بازگشت به فروشگاه
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
