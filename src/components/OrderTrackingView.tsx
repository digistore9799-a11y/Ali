import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, History, PackageCheck, RefreshCw, Search, Truck } from 'lucide-react';
import type { Order, SiteTexts } from '../types/store.ts';
import { DEFAULT_SITE_TEXTS } from '../data/defaultSeed.ts';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STEPS,
  formatPersianDate,
  formatToman,
  sanitizeUrl,
  toPersianDigits,
} from '../lib/persian.ts';
import { trackOrder } from '../lib/api.ts';

interface OrderTrackingViewProps {
  recentOrders: Order[];
  siteTexts?: SiteTexts;
  onSyncOrders: (orders: Order[]) => void;
}

export default function OrderTrackingView({
  recentOrders,
  siteTexts,
  onSyncOrders,
}: OrderTrackingViewProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(siteTexts || {}) };
  const [mode, setMode] = useState<'track' | 'history'>('track');
  const [orderCode, setOrderCode] = useState(recentOrders[0]?.orderCode || '');
  const [phone, setPhone] = useState(recentOrders[0]?.customerPhone || '');
  const [loading, setLoading] = useState(false);
  const [syncingLive, setSyncingLive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [foundOrder, setFoundOrder] = useState<Order | null>(recentOrders[0] || null);
  const [historyList, setHistoryList] = useState<Order[]>(recentOrders);
  const [copiedTrackingId, setCopiedTrackingId] = useState<string | null>(null);

  const mergeSyncedOrders = useCallback(
    (freshList: Order[]) => {
      if (!freshList.length) return;
      const freshMap = new Map(freshList.map((o) => [o.id, o]));
      setFoundOrder((prev) => (prev && freshMap.get(prev.id)) || prev);
      setHistoryList((prev) => prev.map((o) => freshMap.get(o.id) || o));
      onSyncOrders(
        recentOrders.map((o) => freshMap.get(o.id) || o),
      );
    },
    [onSyncOrders, recentOrders],
  );

  const refreshLiveRecentOrders = useCallback(async () => {
    if (!recentOrders.length) return;
    setSyncingLive(true);
    try {
      const results = await Promise.all(
        recentOrders.map((o) =>
          trackOrder(o.orderCode, o.customerPhone).catch(() => o),
        ),
      );
      mergeSyncedOrders(results);
    } finally {
      setSyncingLive(false);
    }
  }, [mergeSyncedOrders, recentOrders]);

  useEffect(() => {
    void refreshLiveRecentOrders();
  }, []);

  useEffect(() => {
    if (recentOrders.length > 0) {
      if (!foundOrder) {
        setFoundOrder(recentOrders[0]);
        setOrderCode((prev) => prev || recentOrders[0].orderCode);
        setPhone((prev) => prev || recentOrders[0].customerPhone);
      }
      if (mode === 'track') {
        setHistoryList(recentOrders);
      }
    }
  }, [recentOrders, mode, foundOrder]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const order = await trackOrder(orderCode, phone);
      setFoundOrder(order);
      mergeSyncedOrders([order]);
    } catch (err) {
      setFoundOrder(null);
      setErrorMsg(err instanceof Error ? err.message : 'سفارش یافت نشد');
    } finally {
      setLoading(false);
    }
  };

  const handleHistoryLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const normalizePhone = (value: string) => value.replace(/\D/g, '');
      if (recentOrders.length || normalizePhone(phone)) {
        const orders = recentOrders.filter(
          (order) => normalizePhone(order.customerPhone) === normalizePhone(phone),
        );
        setHistoryList(orders);
        if (!orders.length) {
          setErrorMsg(
            'برای حفظ حریم خصوصی، جستجوی همه سفارش‌ها فقط با شماره موبایل انجام نمی‌شود. اینجا فقط سفارش‌های ذخیره‌شده روی همین دستگاه نمایش داده می‌شوند.',
          );
        }
      } else {
        setHistoryList([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بازیابی سوابق سفارش');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshSingleOrder = async (target: Order) => {
    setSyncingLive(true);
    setErrorMsg(null);
    try {
      const fresh = await trackOrder(target.orderCode, target.customerPhone);
      setFoundOrder(fresh);
      mergeSyncedOrders([fresh]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بروزرسانی وضعیت');
    } finally {
      setSyncingLive(false);
    }
  };

  const renderOrderCard = (order: Order) => {
    const activeStepIdx = ORDER_STATUS_STEPS.indexOf(order.status);

    return (
      <div
        key={order.id}
        className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F3EFE6]/10 pb-4">
          <div>
            <div className="text-xs text-[#B8B2A6]">کد پیگیری سفارش</div>
            <div className="text-lg font-numeric font-bold text-[#C9A96E]">{order.orderCode}</div>
          </div>
          <div>
            <div className="text-xs text-[#B8B2A6]">تاریخ ثبت</div>
            <div className="text-xs text-[#F3EFE6]">{formatPersianDate(order.createdAt)}</div>
          </div>
          <div>
            <div className="text-xs text-[#B8B2A6]">وضعیت فعلی</div>
            <div className="text-sm font-semibold text-[#C9A96E]">
              {ORDER_STATUS_LABELS[order.status]}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#B8B2A6]">مبلغ نهایی</div>
            <div className="text-sm font-bold text-[#F3EFE6] tabular-nums">
              {formatToman(order.totalToman)}
            </div>
          </div>
          <button
            type="button"
            disabled={syncingLive}
            onClick={() => void handleRefreshSingleOrder(order)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#2C2C36] border border-[#F3EFE6]/12 text-xs text-[#F3EFE6] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A96E] ${syncingLive ? 'animate-spin' : ''}`} />
            بروزرسانی وضعیت
          </button>
        </div>

        {/* Postal Tracking Code sent by Admin */}
        {order.trackingPostalCode && (
          <div className="p-4 rounded-xl bg-[#C9A96E]/10 border border-[#C9A96E]/35 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#F3EFE6]">
              <Truck className="w-4 h-4 text-[#C9A96E]" />
              <span>کد رهگیری پستی / مرسوله ارسال‌شده توسط فروشگاه:</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-numeric text-sm font-bold text-[#C9A96E] tracking-wider">
                {order.trackingPostalCode}
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(order.trackingPostalCode || '');
                    setCopiedTrackingId(order.id);
                    setTimeout(() => setCopiedTrackingId(null), 2000);
                  } catch {
                    // Ignore if clipboard blocked
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#18181C] border border-[#C9A96E]/35 text-[11px] text-[#F3EFE6] hover:border-[#C9A96E] cursor-pointer"
              >
                {copiedTrackingId === order.id ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    کپی شد
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-[#C9A96E]" />
                    کپی کد
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Status Timeline */}
        {order.status !== 'cancelled' ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {ORDER_STATUS_STEPS.map((st, idx) => {
              const reached = idx <= activeStepIdx;
              return (
                <div
                  key={st}
                  className={`p-3 rounded-lg border text-center text-xs ${
                    reached
                      ? 'border-[#C9A96E] bg-[#C9A96E]/12 text-[#F3EFE6]'
                      : 'border-[#F3EFE6]/10 bg-[#141418] text-[#8E897E]'
                  }`}
                >
                  <div className="font-semibold">{ORDER_STATUS_LABELS[st]}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-3 rounded-lg border border-red-500/35 bg-red-950/35 text-xs text-red-200 text-center">
            این سفارش لغو شده است.
          </div>
        )}

        {/* Order Items */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold text-[#C9A96E]">اقلام سفارش</h4>
          {order.items.map((item, idx) => (
            <div
              key={`${item.productId}-${idx}`}
              className="flex items-center justify-between gap-4 py-2 border-b border-[#F3EFE6]/6 text-xs"
            >
              <span className="text-[#F3EFE6]">
                {item.productName} ({item.colorName} · سایز {item.size}) ×{' '}
                {toPersianDigits(item.quantity)}
              </span>
              <span className="text-[#C8C2B6] tabular-nums">
                {formatToman(item.unitPriceToman * item.quantity)}
              </span>
            </div>
          ))}
        </div>

        <div className="text-xs text-[#B8B2A6] flex flex-wrap items-center justify-between gap-3 pt-1">
          <span>
            گیرنده: {order.customerName} — {order.city}، {order.deliveryAddress}
          </span>
          <div className="flex items-center gap-3">
            {order.discountCode && (
              <span className="text-[#C9A96E]">
                کد تخفیف: {order.discountCode} ({formatToman(order.discountAmountToman || 0)})
              </span>
            )}
            <span>
              پرداخت:{' '}
              {order.paymentMethod === 'cod' ? 'پرداخت در محل' : 'انتقال بانکی / کارت به کارت'}
            </span>
            {order.receiptImageUrl && (
              <a
                href={sanitizeUrl(order.receiptImageUrl)}
                target="_blank"
                rel="noreferrer"
                className="text-[#C9A96E] hover:underline"
              >
                مشاهده فیش واریزی
              </a>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#C9A96E] mb-2">{texts.trackingEyebrow}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F3EFE6]">
            {texts.trackingTitle}
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#18181C] border border-[#F3EFE6]/10">
          <button
            onClick={() => {
              setMode('track');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
              mode === 'track' ? 'bg-[#C9A96E] text-[#111113]' : 'text-[#C8C2B6]'
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5" />
            پیگیری با کد سفارش
          </button>
          <button
            onClick={() => {
              setMode('history');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
              mode === 'history' ? 'bg-[#C9A96E] text-[#111113]' : 'text-[#C8C2B6]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            سوابق سفارش‌های همین دستگاه
          </button>
        </div>
      </div>

      {mode === 'track' ? (
        <form
          onSubmit={handleTrack}
          className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label className="block text-xs text-[#C8C2B6] mb-1.5">کد پیگیری سفارش</label>
            <input
              required
              dir="ltr"
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              placeholder="SOHA-XXXXXX"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left focus:outline-none focus:border-[#C9A96E]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8C2B6] mb-1.5">شماره موبایل ثبت‌شده</label>
            <input
              required
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09120000000"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left focus:outline-none focus:border-[#C9A96E]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-sm font-semibold cursor-pointer"
          >
            <Search className="w-4 h-4" />
            {loading ? 'در حال جستجو...' : 'استعلام وضعیت'}
          </button>
        </form>
      ) : (
        <form
          onSubmit={handleHistoryLookup}
          className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/12 p-6 flex flex-col sm:flex-row gap-4 items-end"
        >
          <div className="flex-1 w-full">
            <label className="block text-xs text-[#C8C2B6] mb-1.5">
              شماره موبایل برای فیلتر سفارش‌های ذخیره‌شده روی همین دستگاه
            </label>
            <input
              required
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09120000000"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#111113] border border-[#F3EFE6]/12 text-sm text-[#F3EFE6] text-left focus:outline-none focus:border-[#C9A96E]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#C9A96E] hover:bg-[#D8BC88] text-[#111113] text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <History className="w-4 h-4" />
            {loading ? 'در حال دریافت...' : 'نمایش سفارش‌های ذخیره‌شده'}
          </button>
        </form>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-950/50 border border-red-500/35 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {mode === 'track' && foundOrder && renderOrderCard(foundOrder)}

      {mode === 'history' && (
        <div className="space-y-5">
          {historyList.length === 0 ? (
            <div className="rounded-xl bg-[#18181C] border border-[#F3EFE6]/10 p-10 text-center text-sm text-[#B8B2A6]">
              هنوز سفارشی با این شماره ثبت نشده است.
            </div>
          ) : (
            historyList.map((o) => renderOrderCard(o))
          )}
        </div>
      )}
    </div>
  );
}
