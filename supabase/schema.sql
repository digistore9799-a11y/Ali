-- DigiStore-compatible Supabase schema for the existing SOHA Atelier storefront code.
-- No demo products, coupons, contact details, or fabricated store settings are inserted.
-- Public product media is public; payment receipts are stored in a private bucket.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT '',
  store_tagline TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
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
  payment_methods JSONB NOT NULL DEFAULT '{}'::jsonb,
  site_texts JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name_fa TEXT NOT NULL,
  description_fa TEXT NOT NULL DEFAULT '',
  category_slug TEXT NOT NULL REFERENCES public.categories(slug) ON UPDATE CASCADE ON DELETE RESTRICT,
  archetype TEXT CHECK (archetype IS NULL OR archetype IN ('tshirt', 'jeans', 'pants', 'shirt', 'hoodie', 'coat')),
  price_toman BIGINT NOT NULL DEFAULT 0 CHECK (price_toman >= 0),
  discount_price_toman BIGINT CHECK (discount_price_toman IS NULL OR discount_price_toman >= 0),
  fabric_info TEXT NOT NULL DEFAULT '',
  specifications JSONB NOT NULL DEFAULT '[]'::jsonb,
  colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  model_glb_url TEXT NOT NULL DEFAULT '',
  triposr_status TEXT NOT NULL DEFAULT 'none' CHECK (triposr_status IN ('none', 'queued', 'processing', 'completed', 'failed', 'manual_glb')),
  triposr_views JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  percent INTEGER NOT NULL CHECK (percent > 0 AND percent <= 90),
  min_order_toman BIGINT NOT NULL DEFAULT 0 CHECK (min_order_toman >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.store_settings, public.categories, public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.store_settings, public.categories, public.products TO authenticated;
GRANT SELECT ON public.coupons TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.coupons TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.orders TO authenticated;

DROP POLICY IF EXISTS "profile owner or admin can read profile" ON public.profiles;
CREATE POLICY "profile owner or admin can read profile"
ON public.profiles FOR SELECT TO authenticated
USING (id = (SELECT auth.uid()) OR private.is_admin());

DROP POLICY IF EXISTS "admins can update profiles" ON public.profiles;
CREATE POLICY "admins can update profiles"
ON public.profiles FOR UPDATE TO authenticated
USING (private.is_admin())
WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "public can read store settings" ON public.store_settings;
CREATE POLICY "public can read store settings"
ON public.store_settings FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "admins manage store settings" ON public.store_settings;
DROP POLICY IF EXISTS "admins insert store_settings" ON public.store_settings;
DROP POLICY IF EXISTS "admins update store_settings" ON public.store_settings;
DROP POLICY IF EXISTS "admins delete store_settings" ON public.store_settings;
CREATE POLICY "admins insert store_settings" ON public.store_settings FOR INSERT TO authenticated WITH CHECK (private.is_admin());
CREATE POLICY "admins update store_settings" ON public.store_settings FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
CREATE POLICY "admins delete store_settings" ON public.store_settings FOR DELETE TO authenticated USING (private.is_admin());

DROP POLICY IF EXISTS "public can read categories" ON public.categories;
CREATE POLICY "public can read categories"
ON public.categories FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "admins manage categories" ON public.categories;
DROP POLICY IF EXISTS "admins insert categories" ON public.categories;
DROP POLICY IF EXISTS "admins update categories" ON public.categories;
DROP POLICY IF EXISTS "admins delete categories" ON public.categories;
CREATE POLICY "admins insert categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (private.is_admin());
CREATE POLICY "admins update categories" ON public.categories FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
CREATE POLICY "admins delete categories" ON public.categories FOR DELETE TO authenticated USING (private.is_admin());

DROP POLICY IF EXISTS "public can read products" ON public.products;
CREATE POLICY "public can read products"
ON public.products FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "admins manage products" ON public.products;
DROP POLICY IF EXISTS "admins insert products" ON public.products;
DROP POLICY IF EXISTS "admins update products" ON public.products;
DROP POLICY IF EXISTS "admins delete products" ON public.products;
CREATE POLICY "admins insert products" ON public.products FOR INSERT TO authenticated WITH CHECK (private.is_admin());
CREATE POLICY "admins update products" ON public.products FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
CREATE POLICY "admins delete products" ON public.products FOR DELETE TO authenticated USING (private.is_admin());

DROP POLICY IF EXISTS "public can read active coupons" ON public.coupons;
CREATE POLICY "public can read active coupons"
ON public.coupons FOR SELECT TO anon, authenticated
USING (active = TRUE OR private.is_admin());

DROP POLICY IF EXISTS "admins manage coupons" ON public.coupons;
DROP POLICY IF EXISTS "admins insert coupons" ON public.coupons;
DROP POLICY IF EXISTS "admins update coupons" ON public.coupons;
DROP POLICY IF EXISTS "admins delete coupons" ON public.coupons;
CREATE POLICY "admins insert coupons" ON public.coupons FOR INSERT TO authenticated WITH CHECK (private.is_admin());
CREATE POLICY "admins update coupons" ON public.coupons FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
CREATE POLICY "admins delete coupons" ON public.coupons FOR DELETE TO authenticated USING (private.is_admin());

DROP POLICY IF EXISTS "admins can read orders" ON public.orders;
CREATE POLICY "admins can read orders"
ON public.orders FOR SELECT TO authenticated USING (private.is_admin());

DROP POLICY IF EXISTS "admins can update orders" ON public.orders;
CREATE POLICY "admins can update orders"
ON public.orders FOR UPDATE TO authenticated
USING (private.is_admin()) WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "admins can delete orders" ON public.orders;
CREATE POLICY "admins can delete orders"
ON public.orders FOR DELETE TO authenticated USING (private.is_admin());

-- Order creation validates current database prices and stock; browser-supplied totals are ignored.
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
SET search_path = ''
AS $$
DECLARE
  v_item JSONB;
  v_product public.products%ROWTYPE;
  v_coupon public.coupons%ROWTYPE;
  v_qty INTEGER;
  v_unit_price BIGINT;
  v_subtotal BIGINT := 0;
  v_discount BIGINT := 0;
  v_order_code TEXT;
  v_order_items JSONB := '[]'::jsonb;
  v_order public.orders%ROWTYPE;
BEGIN
  IF COALESCE(BTRIM(p_customer_name), '') = ''
     OR COALESCE(BTRIM(p_customer_phone), '') = ''
     OR COALESCE(BTRIM(p_delivery_address), '') = '' THEN
    RAISE EXCEPTION 'اطلاعات گیرنده و نشانی کامل نیست.';
  END IF;

  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cod', 'bank_transfer') THEN
    RAISE EXCEPTION 'روش پرداخت معتبر نیست.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'سبد خرید معتبر نیست.';
  END IF;
  IF jsonb_array_length(p_items) = 0 OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'تعداد اقلام سفارش معتبر نیست.';
  END IF;

  IF p_payment_method = 'bank_transfer'
     AND p_receipt_image_url IS NOT NULL
     AND p_receipt_image_url NOT LIKE 'receipts/%' THEN
    RAISE EXCEPTION 'مسیر فیش پرداخت معتبر نیست.';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := NULLIF(v_item ->> 'quantity', '')::INTEGER;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN
      RAISE EXCEPTION 'تعداد محصول نامعتبر است.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item ->> 'productId')::UUID
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'محصول مورد نظر یافت نشد.';
    END IF;
    IF v_product.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'موجودی محصول % کافی نیست.', v_product.name_fa;
    END IF;

    v_unit_price := COALESCE(v_product.discount_price_toman, v_product.price_toman);
    v_subtotal := v_subtotal + (v_unit_price * v_qty);
    v_order_items := v_order_items || jsonb_build_array(jsonb_build_object(
      'productId', v_product.id::TEXT,
      'productName', v_product.name_fa,
      'productImage', COALESCE(v_product.images ->> 0, ''),
      'colorName', COALESCE(v_item ->> 'colorName', ''),
      'colorHex', COALESCE(v_item ->> 'colorHex', ''),
      'size', COALESCE(v_item ->> 'size', ''),
      'quantity', v_qty,
      'unitPriceToman', v_unit_price
    ));

    UPDATE public.products
    SET stock_quantity = stock_quantity - v_qty,
        updated_at = NOW()
    WHERE id = v_product.id;
  END LOOP;

  IF p_discount_code IS NOT NULL AND BTRIM(p_discount_code) <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE UPPER(code) = UPPER(BTRIM(p_discount_code))
      AND active = TRUE
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'کد تخفیف نامعتبر یا غیرفعال است.';
    END IF;
    IF v_subtotal < v_coupon.min_order_toman THEN
      RAISE EXCEPTION 'حداقل مبلغ سفارش برای این کد تخفیف رعایت نشده است.';
    END IF;

    v_discount := ROUND((v_subtotal * v_coupon.percent) / 100.0);
  END IF;

  LOOP
    v_order_code := 'SOHA-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 8));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.orders WHERE order_code = v_order_code);
  END LOOP;

  INSERT INTO public.orders (
    order_code, customer_user_id, customer_name, customer_phone,
    city, delivery_address, postal_code, payment_method, payment_note,
    receipt_image_url, discount_code, discount_amount_toman,
    status, items, total_toman
  )
  VALUES (
    v_order_code, (SELECT auth.uid()), BTRIM(p_customer_name), BTRIM(p_customer_phone),
    COALESCE(BTRIM(p_city), ''), BTRIM(p_delivery_address), COALESCE(BTRIM(p_postal_code), ''),
    p_payment_method, COALESCE(p_payment_note, ''),
    CASE WHEN p_payment_method = 'bank_transfer' THEN p_receipt_image_url ELSE NULL END,
    NULLIF(UPPER(BTRIM(COALESCE(p_discount_code, ''))), ''),
    v_discount, 'pending', v_order_items, GREATEST(0, v_subtotal - v_discount)
  )
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT) TO anon, authenticated;

-- Tracking requires both the order code and matching phone; payment receipt paths are never returned publicly.
CREATE OR REPLACE FUNCTION public.track_order(p_order_code TEXT, p_phone TEXT)
RETURNS TABLE (
  id UUID,
  order_code TEXT,
  customer_name TEXT,
  customer_phone TEXT,
  city TEXT,
  delivery_address TEXT,
  postal_code TEXT,
  tracking_postal_code TEXT,
  payment_method TEXT,
  payment_note TEXT,
  receipt_image_url TEXT,
  discount_code TEXT,
  discount_amount_toman BIGINT,
  status TEXT,
  items JSONB,
  total_toman BIGINT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    o.id, o.order_code, o.customer_name, o.customer_phone, o.city,
    o.delivery_address, o.postal_code, o.tracking_postal_code,
    o.payment_method, o.payment_note, NULL::TEXT, o.discount_code,
    o.discount_amount_toman, o.status, o.items, o.total_toman,
    o.created_at, o.updated_at
  FROM public.orders AS o
  WHERE UPPER(BTRIM(o.order_code)) = UPPER(BTRIM(p_order_code))
    AND REGEXP_REPLACE(o.customer_phone, '[^0-9]', '', 'g')
      = REGEXP_REPLACE(COALESCE(p_phone, ''), '[^0-9]', '', 'g')
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.track_order(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_order(TEXT, TEXT) TO anon, authenticated;

-- Phone-only order history is intentionally not exposed: it would disclose private orders to anyone
-- who knows a customer's phone number. Public tracking uses order code + phone instead.

INSERT INTO public.categories (slug, name_fa, description_fa, sort_order) VALUES
  ('tshirts', 'تیشرت', 'تیشرت‌های فروشگاه', 1),
  ('shirts', 'پیراهن', 'پیراهن‌های فروشگاه', 2),
  ('jeans', 'جین', 'محصولات جین', 3),
  ('pants', 'شلوار', 'انواع شلوار', 4),
  ('hoodies', 'هودی', 'هودی و لباس گرم', 5),
  ('other', 'سایر محصولات', 'سایر محصولات فروشگاه', 6)
ON CONFLICT (slug) DO NOTHING;

-- Public catalog media; private receipt storage.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('product-models', 'product-models', TRUE, 52428800, ARRAY['model/gltf-binary', 'model/gltf+json', 'application/octet-stream']),
  ('payment-receipts', 'payment-receipts', FALSE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "admins upload product assets" ON storage.objects;
CREATE POLICY "admins upload product assets"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id IN ('product-images', 'product-models') AND private.is_admin());

DROP POLICY IF EXISTS "admins update product assets" ON storage.objects;
CREATE POLICY "admins update product assets"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id IN ('product-images', 'product-models') AND private.is_admin())
WITH CHECK (bucket_id IN ('product-images', 'product-models') AND private.is_admin());

DROP POLICY IF EXISTS "admins delete product assets" ON storage.objects;
CREATE POLICY "admins delete product assets"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id IN ('product-images', 'product-models') AND private.is_admin());

-- Receipt uploads are handled by the upload-receipt Edge Function.
-- Direct INSERT access for anon/authenticated is intentionally not granted.

DROP POLICY IF EXISTS "admins can read payment receipts" ON storage.objects;
CREATE POLICY "admins can read payment receipts"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'payment-receipts' AND private.is_admin());

DROP POLICY IF EXISTS "admins can delete payment receipts" ON storage.objects;
CREATE POLICY "admins can delete payment receipts"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'payment-receipts' AND private.is_admin());

-- Rate-limited public receipt uploads are mediated by the upload-receipt Edge Function.
CREATE TABLE IF NOT EXISTS private.receipt_upload_rate_limits (
  client_ip INET NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (client_ip, window_start)
);
REVOKE ALL ON TABLE private.receipt_upload_rate_limits
  FROM PUBLIC, anon, authenticated, authenticator, service_role;

CREATE OR REPLACE FUNCTION public.consume_receipt_upload_limit(p_client_ip TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_ip INET;
  v_window TIMESTAMPTZ := date_trunc('hour', statement_timestamp());
  v_count INTEGER;
BEGIN
  IF coalesce(btrim(p_client_ip), '') = '' THEN
    RAISE EXCEPTION 'Client address is required';
  END IF;
  BEGIN
    v_ip := btrim(p_client_ip)::inet;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Invalid client address';
  END;
  INSERT INTO private.receipt_upload_rate_limits(client_ip, window_start, request_count)
  VALUES (v_ip, v_window, 1)
  ON CONFLICT (client_ip, window_start)
  DO UPDATE SET request_count = private.receipt_upload_rate_limits.request_count + 1
  RETURNING request_count INTO v_count;
  DELETE FROM private.receipt_upload_rate_limits
  WHERE window_start < statement_timestamp() - interval '2 days';
  IF v_count > 10 THEN
    RAISE EXCEPTION 'Too many receipt uploads. Try again later.';
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.consume_receipt_upload_limit(TEXT)
  FROM PUBLIC, anon, authenticated, authenticator;
GRANT EXECUTE ON FUNCTION public.consume_receipt_upload_limit(TEXT) TO service_role;
