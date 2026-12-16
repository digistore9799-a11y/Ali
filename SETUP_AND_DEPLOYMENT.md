# راهنمای راه‌اندازی، پایگاه داده و استقرار رایگان (Supabase Free + Cloudflare Pages)

این پروژه به‌گونه‌ای طراحی شده است که هم در محیط سرور Node/Express و هم روی **Cloudflare Pages + Supabase Free** بدون نیاز به سرویس‌های پولی اجرا شود.

---

## ۱. راه‌اندازی پایگاه داده و احراز هویت در Supabase Free

1. در سایت [Supabase](https://supabase.com) یک پروژه رایگان (**Free Tier**) بسازید.
2. وارد بخش **SQL Editor** شوید، محتوای کامل فایل `supabase/schema.sql` را کپی و اجرا (**Run**) کنید. این اسکریپت:
   - جداول `profiles`، `store_settings`، `categories`، `products`، `orders` و `coupons` را می‌سازد.
   - سیاست‌های امنیتی **Row Level Security (RLS)** را فعال می‌کند تا فقط مدیران مجاز امکان تغییر محصولات، قیمت‌ها، موجودی، سفارش‌ها، کدهای تخفیف و تنظیمات فروشگاه را داشته باشند.
   - توابع امن `submit_order`، `track_order` و `get_orders_by_phone` را می‌سازد.
   - باکت ذخیره‌سازی `product-images` را برای تصاویر محصولات و فیش‌های واریزی ایجاد می‌کند.
3. از بخش **Project Settings → API** مقادیر زیر را بردارید:
   - `Project URL` ← مقدار `VITE_SUPABASE_URL`
   - `anon public key` ← مقدار `VITE_SUPABASE_ANON_KEY`
   - **هشدار امنیتی:** هرگز `service_role key` را در کد فرانت‌اند یا متغیرهای `VITE_*` قرار ندهید.

---

## ۲. ساخت اولین مدیر سیستم (First Administrator)

1. در Supabase، به بخش **Authentication → Users** بروید و با ایمیل و رمز عبور دلخواه اولین کاربر مدیر را بسازید.
2. سپس در **SQL Editor** دستور زیر را با ایمیل واقعی خود اجرا کنید تا نقش کاربر به `admin` ارتقا یابد:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'admin@yourdomain.com';
```

3. از این لحظه با ورود از طریق بخش **پنل مدیریت** در وب‌سایت، دسترسی کامل به مدیریت محصولات، سفارش‌ها، مشتریان، کدهای تخفیف، دسته‌بندی‌ها، بنرها و تمام متن‌های سایت خواهید داشت.

> **نکته حالت سرور داخلی (Express Mode):** زمانی که متغیرهای `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY` تنظیم نشده باشند، سرور داخلی Express (`/api/*`) فعال است و در اولین ورود به پنل مدیریت، فرم امن ساخت ایمیل و رمز عبور مدیر (با هش `scrypt`) نمایش داده می‌شود.

---

## ۳. استقرار رایگان روی Cloudflare Pages

1. کد پروژه را در یک مخزن GitHub یا GitLab قرار دهید.
2. وارد داشبورد **Cloudflare Pages** شوید و **Create a project → Connect to Git** را انتخاب کنید.
3. تنظیمات ساخت (**Build settings**):
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. در بخش **Environment variables** مقادیر زیر را اضافه کنید:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. دکمه **Save and Deploy** را بزنید.

---

## ۴. نکات امنیتی

- پوشه‌های `data/` و `uploads/` در فایل `.gitignore` قرار دارند تا اطلاعات حساس ورود مدیر، سفارش‌های آزمایشی و تصاویر آپلودشده وارد مخزن گیت‌هاب نشوند.
- روش‌های پرداخت پیش‌فرض شامل **پرداخت در محل (COD)** و **انتقال بانکی / کارت به کارت** همراه با آپلود تصویر فیش هستند و سایت هرگز رمز کارت بانکی یا CVV2 مشتریان را دریافت یا ذخیره نمی‌کند.
