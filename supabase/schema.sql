-- ==============================================================================
-- SOHA Atelier (آتلیه سُها) — Supabase PostgreSQL Schema & Row Level Security
-- Free-Tier Ready | Run this entire script inside Supabase SQL Editor
-- ==============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. User Profiles & Role-Based Access Control
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatically create a customer profile when a user signs up in Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Security Definer helper for RLS admin verification
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- 3. Store Settings (Singleton Configuration Editable via Admin Panel)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL,
  store_tagline TEXT NOT NULL DEFAULT '',
  logo_url TEXT DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  working_hours TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
  telegram_url TEXT NOT NULL DEFAULT '',
  about_text TEXT NOT NULL DEFAULT '',
  shipping_policy TEXT NOT NULL DEFAULT '',
  return_policy TEXT NOT NULL DEFAULT '',
  support_info TEXT NOT NULL DEFAULT '',
  hero_banners JSONB NOT NULL DEFAULT '[]'::jsonb,
  payment_methods JSONB NOT NULL DEFAULT '{"cod":{"enabled":true,"title":"پرداخت در محل (نقدی یا کارتخوان سیار)","description":"تسویه مبلغ سفارش هنگام تحویل بسته به مامور ارسال"},"bank_transfer":{"enabled":true,"title":"انتقال بانکی / کارت به کارت","description":"اطلاعات حساب بانکی پس از تایید موجودی توسط پشتیبانی برای شما ارسال می‌شود"}}'::jsonb,
  site_texts JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Product Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Products Catalog (with 3D GLB/GLTF & TripoSR metadata)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL DEFAULT '',
  category_slug TEXT NOT NULL REFERENCES public.categories(slug) ON UPDATE CASCADE,
  price_toman BIGINT NOT NULL CHECK (price_toman >= 0),
  discount_price_toman BIGINT CHECK (discount_price_toman IS NULL OR discount_price_toman >= 0),
  fabric_info TEXT NOT NULL DEFAULT '',
  specifications JSONB NOT NULL DEFAULT '[]'::jsonb,
  colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  model_glb_url TEXT DEFAULT '',
  triposr_status TEXT NOT NULL DEFAULT 'none' CHECK (triposr_status IN ('none', 'queued', 'processing', 'completed', 'failed', 'manual_glb')),
  triposr_views JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Customer Orders (NEVER stores bank card PINs, CVV, or sensitive credentials)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT UNIQUE NOT NULL,
  customer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  delivery_address TEXT NOT NULL,
  postal_code TEXT NOT NULL DEFAULT '',
  tracking_postal_code TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'bank_transfer')),
  payment_note TEXT NOT NULL DEFAULT '',
  receipt_image_url TEXT,
  discount_code TEXT,
  discount_amount_toman BIGINT NOT NULL DEFAULT 0 CHECK (discount_amount_toman >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_toman BIGINT NOT NULL CHECK (total_toman >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6b. Discount Coupons
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  percent INTEGER NOT NULL CHECK (percent > 0 AND percent <= 90),
  min_order_toman BIGINT NOT NULL DEFAULT 0 CHECK (min_order_toman >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Atomic Order Submission & Stock Check RPC
CREATE OR REPLACE FUNCTION public.submit_order(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_city TEXT,
  p_delivery_address TEXT,
  p_postal_code TEXT,
  p_payment_method TEXT,
  p_payment_note TEXT,
  p_items JSONB,
  p_receipt_image_url TEXT DEFAULT NULL,
  p_discount_code TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
  v_product public.products;
  v_coupon public.coupons;
  v_unit_price BIGINT;
  v_total BIGINT := 0;
  v_discount_amount BIGINT := 0;
  v_applied_code TEXT := NULL;
  v_order_code TEXT;
  v_order public.orders;
  v_qty INTEGER;
BEGIN
  IF p_payment_method NOT IN ('cod', 'bank_transfer') THEN
    RAISE EXCEPTION 'روش پرداخت معتبر نیست';
  END IF;

  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'سبد خرید خالی است';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item->>'quantity')::INTEGER, 0);
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'تعداد محصول نامعتبر است';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'productId')::UUID
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'محصول مورد نظر یافت نشد';
    END IF;

    IF v_product.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'موجودی محصول % کافی نیست', v_product.name_fa;
    END IF;

    v_unit_price := COALESCE(v_product.discount_price_toman, v_product.price_toman);
    v_total := v_total + (v_unit_price * v_qty);

    UPDATE public.products
    SET stock_quantity = stock_quantity - v_qty,
        updated_at = NOW()
    WHERE id = v_product.id;
  END LOOP;

  IF p_discount_code IS NOT NULL AND TRIM(p_discount_code) <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE UPPER(code) = UPPER(TRIM(p_discount_code)) AND active = TRUE
    LIMIT 1;

    IF FOUND AND v_total >= v_coupon.min_order_toman THEN
      v_applied_code := v_coupon.code;
      v_discount_amount := ROUND((v_total * v_coupon.percent) / 100.0);
      v_total := GREATEST(0, v_total - v_discount_amount);
    END IF;
  END IF;

  v_order_code := 'SOHA-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));

  INSERT INTO public.orders (
    order_code, customer_user_id, customer_name, customer_phone,
    city, delivery_address, postal_code, payment_method, payment_note,
    receipt_image_url, discount_code, discount_amount_toman,
    status, items, total_toman
  ) VALUES (
    v_order_code, auth.uid(), p_customer_name, p_customer_phone,
    p_city, p_delivery_address, p_postal_code, p_payment_method, COALESCE(p_payment_note, ''),
    NULLIF(TRIM(COALESCE(p_receipt_image_url, '')), ''), v_applied_code, v_discount_amount,
    'pending', p_items, v_total
  )
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- Secure Order Tracking RPC (requires matching order_code AND customer_phone)
CREATE OR REPLACE FUNCTION public.track_order(
  p_order_code TEXT,
  p_phone TEXT
)
RETURNS SETOF public.orders
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.orders
  WHERE UPPER(TRIM(order_code)) = UPPER(TRIM(p_order_code))
    AND REGEXP_REPLACE(customer_phone, '[^0-9]', '', 'g') = REGEXP_REPLACE(p_phone, '[^0-9]', '', 'g')
  LIMIT 1;
$$;

-- Order history lookup by phone number
CREATE OR REPLACE FUNCTION public.get_orders_by_phone(
  p_phone TEXT
)
RETURNS SETOF public.orders
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.orders
  WHERE REGEXP_REPLACE(customer_phone, '[^0-9]', '', 'g') = REGEXP_REPLACE(p_phone, '[^0-9]', '', 'g')
  ORDER BY created_at DESC
  LIMIT 50;
$$;

-- 8. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
CREATE POLICY "Admins can update profiles" ON public.profiles
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Store Settings Policies
DROP POLICY IF EXISTS "Public can read store settings" ON public.store_settings;
CREATE POLICY "Public can read store settings" ON public.store_settings
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins can modify store settings" ON public.store_settings;
CREATE POLICY "Admins can modify store settings" ON public.store_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Categories Policies
DROP POLICY IF EXISTS "Public can read categories" ON public.categories;
CREATE POLICY "Public can read categories" ON public.categories
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins can modify categories" ON public.categories;
CREATE POLICY "Admins can modify categories" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Products Policies
DROP POLICY IF EXISTS "Public can read products" ON public.products;
CREATE POLICY "Public can read products" ON public.products
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins can modify products" ON public.products;
CREATE POLICY "Admins can modify products" ON public.products
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Orders Policies
DROP POLICY IF EXISTS "Customers view own orders or admin views all" ON public.orders;
CREATE POLICY "Customers view own orders or admin views all" ON public.orders
  FOR SELECT USING (auth.uid() = customer_user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins update orders" ON public.orders;
CREATE POLICY "Admins update orders" ON public.orders
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete orders" ON public.orders;
CREATE POLICY "Admins delete orders" ON public.orders
  FOR DELETE USING (public.is_admin());

-- Coupons Policies
DROP POLICY IF EXISTS "Public can read active coupons" ON public.coupons;
CREATE POLICY "Public can read active coupons" ON public.coupons
  FOR SELECT USING (active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can modify coupons" ON public.coupons;
CREATE POLICY "Admins can modify coupons" ON public.coupons
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9. Storage Buckets & Policies (Supabase Free 1GB Storage)
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-models', 'product-models', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read product images" ON storage.objects;
CREATE POLICY "Public read product images" ON storage.objects
  FOR SELECT USING (bucket_id IN ('product-images', 'product-models'));

DROP POLICY IF EXISTS "Admins upload product assets" ON storage.objects;
CREATE POLICY "Admins upload product assets" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id IN ('product-images', 'product-models') AND public.is_admin());

DROP POLICY IF EXISTS "Customers upload bank transfer receipts" ON storage.objects;
CREATE POLICY "Customers upload bank transfer receipts" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'product-images' AND (storage.foldername(name))[1] = 'receipts');

DROP POLICY IF EXISTS "Admins update product assets" ON storage.objects;
CREATE POLICY "Admins update product assets" ON storage.objects
  FOR UPDATE USING (bucket_id IN ('product-images', 'product-models') AND public.is_admin());

DROP POLICY IF EXISTS "Admins delete product assets" ON storage.objects;
CREATE POLICY "Admins delete product assets" ON storage.objects
  FOR DELETE USING (bucket_id IN ('product-images', 'product-models') AND public.is_admin());

-- 10. Seed Categories
INSERT INTO public.categories (slug, name_fa, description_fa, sort_order) VALUES
  ('tshirts', 'تیشرت', 'تیشرت‌های نخی سنگین و برش معماری', 1),
  ('jeans', 'جین', 'دنیم‌های خام و سلویج دست‌دوز', 2),
  ('pants', 'شلوار', 'شلوارهای پارچه‌ای پشمی و رسمی', 3),
  ('shirts', 'پیراهن', 'پیراهن‌های ابریشم و لینن ساختاریافته', 4),
  ('hoodies', 'هودی', 'هودی‌های دورس سنگین و مینیمال', 5),
  ('other', 'سایر پوشاک', 'کت‌ها، پالتوها و اکسسوری‌های کلکسیون', 6)
ON CONFLICT (slug) DO NOTHING;

-- 11. Seed Editable Store Settings (Clearly Marked Demo Placeholders)
INSERT INTO public.store_settings (
  id, store_name, store_tagline, phone, whatsapp, address, city, working_hours,
  instagram_url, telegram_url, about_text, shipping_policy, return_policy, support_info, hero_banners
) VALUES (
  1,
  'آتلیه سُها',
  'خانه مد معاصر و بوتیک آنلاین پوشاک دست‌دوز',
  '۰۲۱-۰۰۰۰۰۰۰۰ (اطلاعات نمایشی — قابل ویرایش)',
  'https://wa.me/989000000000',
  'آدرس نمایشی فروشگاه (لطفاً از پنل مدیریت ویرایش کنید)',
  'تهران (نمایشی)',
  'شنبه تا پنجشنبه، ۱۰ تا ۲۱ (قابل تنظیم)',
  'https://instagram.com/soha.atelier.demo',
  'https://t.me/soha_atelier_demo',
  'آتلیه سُها یک خانه مد دیجیتال و فیزیکی است که برش‌های معماری، پارچه‌های طبیعی ارگانیک و جزئیات دقیق دوخت را پیش از خرید در اختیار شما می‌گذارد.',
  'ارسال سفارش‌ها در شهر تهران ظرف ۲۴ تا ۴۸ ساعت کاری و به سراسر ایران از طریق پست پیشتاز یا تیپاکس ظرف ۳ تا ۵ روز کاری انجام می‌شود.',
  'امکان تعویض سایز و بازگشت کالا تا ۷ روز پس از تحویل، مشروط به حفظ تگ اصالت و عدم استفاده از لباس فراهم است.',
  'پشتیبانی مشتریان از طریق تلفن و واتساپ در ساعات کاری پاسخگوی سوالات شما درباره سایز، جنس پارچه و پیگیری سفارش است.'
  ,
  '[{"id":"banner-1","title":"کلکسیون معماری زمستان","subtitle":"طراحی مینیمال با الیاف طبیعی و برش معماری","ctaText":"مشاهده کلکسیون","targetView":"catalog","active":true}]'::jsonb
) ON CONFLICT (id) DO NOTHING;

-- 12. Seed Default Coupon
INSERT INTO public.coupons (code, percent, min_order_toman, active) VALUES
  ('SOHA10', 10, 2000000, TRUE)
ON CONFLICT (code) DO NOTHING;
