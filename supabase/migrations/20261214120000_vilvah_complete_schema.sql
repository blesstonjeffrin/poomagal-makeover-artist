-- ============================================================================
-- VILVAH BRIDAL JEWELLERY | SALEM — Complete Production Supabase Schema
-- Migration: 20261214120000_vilvah_complete_schema.sql
-- Safe to run in Supabase SQL Editor. Preserves non-destructive semantics.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared updated_at trigger helper
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- A. profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  city TEXT DEFAULT '',
  state TEXT DEFAULT 'Tamil Nadu',
  pincode TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent privilege escalation: customers can never alter their own role
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_user NOT IN ('postgres', 'supabase_admin')
       AND COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
      RAISE EXCEPTION 'Unauthorized: role cannot be modified from client requests.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- Auto-initialize profile on new user registration (always forced to 'customer')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Authoritative server-side admin verification helper (never trusts client state/email)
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
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- B. categories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- C. products
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL DEFAULT 'Bangles',
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  craft_style TEXT NOT NULL DEFAULT 'Temple Gold',
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  short_description TEXT NOT NULL DEFAULT '',
  ritual_note TEXT NOT NULL DEFAULT '',
  sku TEXT UNIQUE,
  price NUMERIC(12,2) NOT NULL CHECK (price > 0),
  sale_price NUMERIC(12,2) CHECK (sale_price IS NULL OR sale_price > 0),
  original_price NUMERIC(12,2) CHECK (original_price IS NULL OR original_price >= 0),
  discount_percent INTEGER NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 95),
  discount_label TEXT,
  tag TEXT,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  product_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  specs JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  rating NUMERIC(3,2) DEFAULT 4.9,
  review_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category_active ON public.products (category_id, is_active);
CREATE INDEX IF NOT EXISTS idx_products_featured ON public.products (featured, is_active);
CREATE INDEX IF NOT EXISTS idx_products_new_arrival ON public.products (is_new_arrival, is_active);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Combo Offers (Extension aligned with existing frontend combo feature)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.combo_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(12,2) NOT NULL CHECK (discount_value > 0),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '365 days')::DATE,
  stock_quantity INTEGER NOT NULL DEFAULT 15 CHECK (stock_quantity >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.combo_offer_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  combo_id UUID NOT NULL REFERENCES public.combo_offers(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  UNIQUE (combo_id, product_id)
);

DROP TRIGGER IF EXISTS trg_combo_offers_updated_at ON public.combo_offers;
CREATE TRIGGER trg_combo_offers_updated_at
  BEFORE UPDATE ON public.combo_offers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- D. carts & E. cart_items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_carts_updated_at ON public.carts;
CREATE TRIGGER trg_carts_updated_at
  BEFORE UPDATE ON public.carts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  combo_id UUID REFERENCES public.combo_offers(id) ON DELETE CASCADE,
  variant_id TEXT NOT NULL DEFAULT 'default',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_cart_item_target CHECK (
    (product_id IS NOT NULL AND combo_id IS NULL) OR
    (product_id IS NULL AND combo_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_items_unique_product
  ON public.cart_items (cart_id, product_id, variant_id)
  WHERE product_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_items_unique_combo
  ON public.cart_items (cart_id, combo_id)
  WHERE combo_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_cart_items_updated_at ON public.cart_items;
CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- F. addresses
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  landmark TEXT DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Salem',
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  pincode TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON public.addresses (user_id, is_default);

-- ----------------------------------------------------------------------------
-- G. orders & H. order_items & order_status_history
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  delivery_method TEXT NOT NULL DEFAULT 'courier' CHECK (delivery_method IN ('courier', 'pickup')),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  coupon_code TEXT,
  shipping_charge NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_charge >= 0),
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Paid', 'Failed', 'Refunded', 'Partially Refunded')),
  order_status TEXT NOT NULL DEFAULT 'Pending' CHECK (order_status IN ('Pending', 'New Order', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Return Requested', 'Returned', 'Refunded')),
  shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb,
  customer_notes TEXT DEFAULT '',
  payment_received_at TIMESTAMPTZ,
  packed_at TIMESTAMPTZ,
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  tracking_number TEXT,
  courier_name TEXT,
  receipt_number TEXT,
  receipt_generated_at TIMESTAMPTZ,
  receipt_file_path TEXT,
  notification_tracking_information JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_receipt_unique
  ON public.orders (receipt_number)
  WHERE receipt_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (order_status, payment_status, created_at DESC);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  product_image TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Jewellery',
  variant_id TEXT DEFAULT 'default',
  variant_name TEXT DEFAULT 'Standard',
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  original_unit_price NUMERIC(12,2) NOT NULL CHECK (original_unit_price >= 0),
  discount_per_unit NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_per_unit >= 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items (order_id);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT DEFAULT '',
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_history_order ON public.order_status_history (order_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- I. payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  payment_gateway TEXT NOT NULL DEFAULT 'razorpay',
  gateway_order_id TEXT,
  gateway_payment_id TEXT,
  gateway_signature TEXT,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
  payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Paid', 'Failed', 'Refunded', 'Partially Refunded')),
  payment_method TEXT NOT NULL DEFAULT 'upi',
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_gateway_payment_unique
  ON public.payments (gateway_payment_id)
  WHERE gateway_payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments (order_id);

DROP TRIGGER IF EXISTS trg_payments_updated_at ON public.payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- J. inventory_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL CHECK (change_type IN ('order_placed', 'order_cancelled', 'admin_adjustment', 'initial_seed')),
  quantity_changed INTEGER NOT NULL,
  previous_quantity INTEGER NOT NULL CHECK (previous_quantity >= 0),
  new_quantity INTEGER NOT NULL CHECK (new_quantity >= 0),
  reference_id TEXT,
  notes TEXT DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_logs_product ON public.inventory_logs (product_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- K. wishlist
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wishlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.combo_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.combo_offer_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;

-- profiles
DROP POLICY IF EXISTS "Users read own profile or admin reads all" ON public.profiles;
CREATE POLICY "Users read own profile or admin reads all" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users update own profile or admin updates all" ON public.profiles;
CREATE POLICY "Users update own profile or admin updates all" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- categories
DROP POLICY IF EXISTS "Public read active categories" ON public.categories;
CREATE POLICY "Public read active categories" ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage categories" ON public.categories;
CREATE POLICY "Admins manage categories" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- products
DROP POLICY IF EXISTS "Public read active products" ON public.products;
CREATE POLICY "Public read active products" ON public.products
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage products" ON public.products;
CREATE POLICY "Admins manage products" ON public.products
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- combo_offers & combo_offer_items
DROP POLICY IF EXISTS "Public read active combos" ON public.combo_offers;
CREATE POLICY "Public read active combos" ON public.combo_offers
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage combos" ON public.combo_offers;
CREATE POLICY "Admins manage combos" ON public.combo_offers
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public read combo items" ON public.combo_offer_items;
CREATE POLICY "Public read combo items" ON public.combo_offer_items
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.combo_offers c
      WHERE c.id = combo_id AND c.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "Admins manage combo items" ON public.combo_offer_items;
CREATE POLICY "Admins manage combo items" ON public.combo_offer_items
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- carts & cart_items
DROP POLICY IF EXISTS "Users manage own cart" ON public.carts;
CREATE POLICY "Users manage own cart" ON public.carts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own cart items" ON public.cart_items;
CREATE POLICY "Users manage own cart items" ON public.cart_items
  FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

-- addresses
DROP POLICY IF EXISTS "Users manage own addresses" ON public.addresses;
CREATE POLICY "Users manage own addresses" ON public.addresses
  FOR ALL USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- wishlist
DROP POLICY IF EXISTS "Users manage own wishlist" ON public.wishlist;
CREATE POLICY "Users manage own wishlist" ON public.wishlist
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- orders, order_items, order_status_history, payments
DROP POLICY IF EXISTS "Customers view own orders; admins view all" ON public.orders;
CREATE POLICY "Customers view own orders; admins view all" ON public.orders
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage orders" ON public.orders;
CREATE POLICY "Admins manage orders" ON public.orders
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Customers view own order items; admins manage" ON public.order_items;
CREATE POLICY "Customers view own order items; admins manage" ON public.order_items
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins manage order items" ON public.order_items;
CREATE POLICY "Admins manage order items" ON public.order_items
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Customers view own order history; admins manage" ON public.order_status_history;
CREATE POLICY "Customers view own order history; admins manage" ON public.order_status_history
  FOR SELECT USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins manage order history" ON public.order_status_history;
CREATE POLICY "Admins manage order history" ON public.order_status_history
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Customers view own payments; admins manage" ON public.payments;
CREATE POLICY "Customers view own payments; admins manage" ON public.payments
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage payments" ON public.payments;
CREATE POLICY "Admins manage payments" ON public.payments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- inventory_logs (Admins only)
DROP POLICY IF EXISTS "Admins manage inventory logs" ON public.inventory_logs;
CREATE POLICY "Admins manage inventory logs" ON public.inventory_logs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- ATOMIC TRANSACTIONAL RPCs
-- ============================================================================

-- 1. Atomic Order Creation with Authoritative DB Pricing & Stock Reservation
CREATE OR REPLACE FUNCTION public.create_verified_order(
  p_items JSONB,
  p_shipping_address JSONB,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT DEFAULT '',
  p_delivery_method TEXT DEFAULT 'courier',
  p_payment_method TEXT DEFAULT 'upi',
  p_coupon_code TEXT DEFAULT NULL,
  p_customer_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_item JSONB;
  v_prod public.products%ROWTYPE;
  v_combo public.combo_offers%ROWTYPE;
  v_combo_item RECORD;
  v_qty INTEGER;
  v_variant_id TEXT;
  v_variant_obj JSONB;
  v_variant_name TEXT;
  v_price_delta NUMERIC(12,2);
  v_unit_price NUMERIC(12,2);
  v_original_unit NUMERIC(12,2);
  v_eligible_individual NUMERIC(12,2) := 0;
  v_subtotal NUMERIC(12,2) := 0;
  v_discount NUMERIC(12,2) := 0;
  v_coupon_pct INTEGER := 0;
  v_clean_coupon TEXT := UPPER(TRIM(COALESCE(p_coupon_code, '')));
  v_shipping NUMERIC(12,2) := 0;
  v_total NUMERIC(12,2);
  v_order_id UUID;
  v_order_number TEXT;
  v_delivery TEXT := CASE WHEN p_delivery_method = 'pickup' THEN 'pickup' ELSE 'courier' END;
  v_pay_method TEXT := CASE WHEN p_payment_method IN ('upi', 'card', 'cod', 'online') THEN p_payment_method ELSE 'upi' END;
  v_combo_ind NUMERIC(12,2);
  v_combo_final NUMERIC(12,2);
  v_combo_disc NUMERIC(12,2);
  v_cart_id UUID;
BEGIN
  IF TRIM(COALESCE(p_customer_name, '')) = '' OR TRIM(COALESCE(p_customer_phone, '')) = '' THEN
    RAISE EXCEPTION 'Customer name and phone number are required.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Your shopping bag is empty.';
  END IF;

  v_order_number := 'VLV-' || LPAD((FLOOR(100000 + RANDOM() * 899999))::TEXT, 6, '0');
  WHILE EXISTS (SELECT 1 FROM public.orders WHERE order_number = v_order_number) LOOP
    v_order_number := 'VLV-' || LPAD((FLOOR(100000 + RANDOM() * 899999))::TEXT, 6, '0');
  END LOOP;

  -- Create shell order first so order_items can reference v_order_id cleanly
  INSERT INTO public.orders (
    order_number, user_id, customer_name, customer_phone, customer_email,
    delivery_method, subtotal, discount, coupon_code, shipping_charge, tax_amount, total_amount,
    payment_status, order_status, shipping_address, customer_notes
  ) VALUES (
    v_order_number, v_user_id, TRIM(p_customer_name), TRIM(p_customer_phone), TRIM(COALESCE(p_customer_email, '')),
    v_delivery, 0, 0, NULL, 0, 0, 0,
    'Pending', 'Pending', COALESCE(p_shipping_address, '{}'::jsonb), COALESCE(p_customer_notes, '')
  )
  RETURNING id INTO v_order_id;

  -- Lock products, compute trusted DB prices, deduct stock atomically
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := COALESCE((v_item ->> 'quantity')::INTEGER, 0);
    IF v_qty < 1 THEN
      CONTINUE;
    END IF;

    IF COALESCE(v_item ->> 'itemType', 'product') = 'combo' AND NULLIF(v_item ->> 'comboId', '') IS NOT NULL THEN
      SELECT * INTO v_combo
      FROM public.combo_offers
      WHERE id = (v_item ->> 'comboId')::UUID
        AND is_active = TRUE
        AND CURRENT_DATE BETWEEN start_date AND expiry_date
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected combo offer is unavailable or expired.';
      END IF;
      IF v_combo.stock_quantity < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for combo "%".', v_combo.name;
      END IF;

      v_combo_ind := 0;
      FOR v_combo_item IN
        SELECT coi.quantity AS piece_qty, p.*
        FROM public.combo_offer_items coi
        JOIN public.products p ON p.id = coi.product_id
        WHERE coi.combo_id = v_combo.id
        FOR UPDATE OF p
      LOOP
        IF NOT v_combo_item.is_active OR v_combo_item.stock_quantity < (v_combo_item.piece_qty * v_qty) THEN
          RAISE EXCEPTION 'An ornament inside combo "%" is out of stock.', v_combo.name;
        END IF;

        v_combo_ind := v_combo_ind + (COALESCE(v_combo_item.sale_price, v_combo_item.price) * v_combo_item.piece_qty);

        UPDATE public.products
        SET stock_quantity = stock_quantity - (v_combo_item.piece_qty * v_qty)
        WHERE id = v_combo_item.id;

        INSERT INTO public.inventory_logs (
          product_id, change_type, quantity_changed, previous_quantity, new_quantity, reference_id, notes, created_by
        ) VALUES (
          v_combo_item.id,
          'order_placed',
          -(v_combo_item.piece_qty * v_qty),
          v_combo_item.stock_quantity,
          v_combo_item.stock_quantity - (v_combo_item.piece_qty * v_qty),
          v_order_number,
          'Combo order reserved: ' || v_combo.name,
          v_user_id
        );
      END LOOP;

      IF v_combo.discount_type = 'percentage' THEN
        v_combo_disc := ROUND((v_combo_ind * v_combo.discount_value) / 100.0);
      ELSE
        v_combo_disc := LEAST(v_combo.discount_value, GREATEST(0, v_combo_ind - 1));
      END IF;
      v_combo_final := GREATEST(1, v_combo_ind - v_combo_disc);

      UPDATE public.combo_offers
      SET stock_quantity = stock_quantity - v_qty
      WHERE id = v_combo.id;

      INSERT INTO public.order_items (
        order_id, product_id, product_name, product_image, category,
        variant_id, variant_name, quantity, original_unit_price, discount_per_unit, unit_price, subtotal
      ) VALUES (
        v_order_id, NULL, v_combo.name, v_combo.image_url, 'Combo Offer',
        'combo-bundle', 'Combo Offer Bundle', v_qty, v_combo_ind, v_combo_disc, v_combo_final, v_combo_final * v_qty
      );

      v_subtotal := v_subtotal + (v_combo_final * v_qty);
    ELSE
      SELECT * INTO v_prod
      FROM public.products
      WHERE id = (v_item ->> 'productId')::UUID
        AND is_active = TRUE
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'One or more selected ornaments are no longer available.';
      END IF;
      IF v_prod.stock_quantity < v_qty THEN
        RAISE EXCEPTION 'Only % unit(s) available for "%".', v_prod.stock_quantity, v_prod.name;
      END IF;

      v_variant_id := COALESCE(v_item ->> 'variantId', 'default');
      v_variant_name := 'Standard';
      v_price_delta := 0;

      IF jsonb_typeof(v_prod.variants) = 'array' THEN
        SELECT elem INTO v_variant_obj
        FROM jsonb_array_elements(v_prod.variants) elem
        WHERE elem ->> 'id' = v_variant_id
        LIMIT 1;
        IF v_variant_obj IS NOT NULL THEN
          v_variant_name := COALESCE(v_variant_obj ->> 'name', 'Standard');
          v_price_delta := COALESCE((v_variant_obj ->> 'priceDelta')::NUMERIC, 0);
        END IF;
      END IF;

      v_unit_price := GREATEST(1, ROUND(COALESCE(v_prod.sale_price, v_prod.price) + v_price_delta));
      v_original_unit := GREATEST(v_unit_price, ROUND(COALESCE(v_prod.original_price, v_prod.price) + v_price_delta));

      UPDATE public.products
      SET stock_quantity = stock_quantity - v_qty
      WHERE id = v_prod.id;

      INSERT INTO public.inventory_logs (
        product_id, change_type, quantity_changed, previous_quantity, new_quantity, reference_id, notes, created_by
      ) VALUES (
        v_prod.id,
        'order_placed',
        -v_qty,
        v_prod.stock_quantity,
        v_prod.stock_quantity - v_qty,
        v_order_number,
        'Order ' || v_order_number || ' placed',
        v_user_id
      );

      INSERT INTO public.order_items (
        order_id, product_id, product_name, product_image, category,
        variant_id, variant_name, quantity, original_unit_price, discount_per_unit, unit_price, subtotal
      ) VALUES (
        v_order_id,
        v_prod.id,
        v_prod.name,
        COALESCE(v_prod.product_images ->> 0, ''),
        v_prod.category_name,
        v_variant_id,
        v_variant_name,
        v_qty,
        v_original_unit,
        GREATEST(0, v_original_unit - v_unit_price),
        v_unit_price,
        v_unit_price * v_qty
      );

      v_eligible_individual := v_eligible_individual + (v_unit_price * v_qty);
      v_subtotal := v_subtotal + (v_unit_price * v_qty);
    END IF;
  END LOOP;

  IF v_subtotal <= 0 THEN
    RAISE EXCEPTION 'Order must contain at least one valid item.';
  END IF;

  -- Coupon business rules (matches existing storefront coupons; applied to individual products only)
  IF v_clean_coupon = 'VILVAH10' THEN
    v_coupon_pct := 10;
  ELSIF v_clean_coupon = 'BRIDAL15' THEN
    v_coupon_pct := 15;
  ELSE
    v_clean_coupon := NULL;
  END IF;

  IF v_coupon_pct > 0 AND v_eligible_individual > 0 THEN
    v_discount := ROUND((v_eligible_individual * v_coupon_pct) / 100.0);
  END IF;

  v_total := GREATEST(0, v_subtotal - v_discount + v_shipping);

  UPDATE public.orders
  SET subtotal = v_subtotal,
      discount = v_discount,
      coupon_code = v_clean_coupon,
      shipping_charge = v_shipping,
      total_amount = v_total
  WHERE id = v_order_id;

  INSERT INTO public.order_status_history (order_id, previous_status, new_status, note, updated_by)
  VALUES (v_order_id, NULL, 'Pending', 'Order created; awaiting payment verification.', v_user_id);

  -- IMPORTANT: Never mark payment as Paid on client order creation; stays Pending until Razorpay signature/webhook or admin confirmation
  INSERT INTO public.payments (
    order_id, user_id, payment_gateway, amount, payment_status, payment_method
  ) VALUES (
    v_order_id, v_user_id, CASE WHEN v_pay_method = 'cod' THEN 'cod' ELSE 'razorpay' END,
    v_total, 'Pending', v_pay_method
  );

  -- Clear user's persisted cart automatically if authenticated
  IF v_user_id IS NOT NULL THEN
    SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_user_id;
    IF v_cart_id IS NOT NULL THEN
      DELETE FROM public.cart_items WHERE cart_id = v_cart_id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'shipping_charge', v_shipping,
    'total_amount', v_total,
    'payment_status', 'Pending',
    'order_status', 'Pending'
  );
END;
$$;

-- 2. Admin Stock Adjustment + Inventory Audit Log RPC
CREATE OR REPLACE FUNCTION public.admin_adjust_stock(
  p_product_id UUID,
  p_new_quantity INTEGER,
  p_notes TEXT DEFAULT 'Admin stock update'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev INTEGER;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin access required.';
  END IF;
  IF p_new_quantity < 0 THEN
    RAISE EXCEPTION 'Stock quantity cannot be negative.';
  END IF;

  SELECT stock_quantity INTO v_prev
  FROM public.products
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found.';
  END IF;

  UPDATE public.products
  SET stock_quantity = p_new_quantity
  WHERE id = p_product_id;

  IF p_new_quantity <> v_prev THEN
    INSERT INTO public.inventory_logs (
      product_id, change_type, quantity_changed, previous_quantity, new_quantity, reference_id, notes, created_by
    ) VALUES (
      p_product_id, 'admin_adjustment', (p_new_quantity - v_prev), v_prev, p_new_quantity, NULL, COALESCE(p_notes, ''), auth.uid()
    );
  END IF;

  RETURN p_new_quantity;
END;
$$;

-- 3. Public Order Tracking RPC (Requires matching Order Number + Last 6+ Phone digits)
CREATE OR REPLACE FUNCTION public.track_order_public(
  p_order_number TEXT,
  p_phone TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_input_digits TEXT := REGEXP_REPLACE(COALESCE(p_phone, ''), '\D', '', 'g');
  v_order_digits TEXT;
  v_items JSONB;
  v_history JSONB;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE UPPER(order_number) = UPPER(TRIM(COALESCE(p_order_number, '')));

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_order_digits := REGEXP_REPLACE(COALESCE(v_order.customer_phone, ''), '\D', '', 'g');
  IF LENGTH(v_input_digits) < 10 OR RIGHT(v_order_digits, 10) <> RIGHT(v_input_digits, 10) THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'product_name', oi.product_name,
    'product_image', oi.product_image,
    'variant_name', oi.variant_name,
    'quantity', oi.quantity,
    'unit_price', oi.unit_price,
    'subtotal', oi.subtotal
  )), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'new_status', h.new_status,
    'note', h.note,
    'created_at', h.created_at
  ) ORDER BY h.created_at DESC), '[]'::jsonb)
  INTO v_history
  FROM public.order_status_history h
  WHERE h.order_id = v_order.id;

  RETURN jsonb_build_object(
    'order_number', v_order.order_number,
    'order_status', v_order.order_status,
    'payment_status', v_order.payment_status,
    'delivery_method', v_order.delivery_method,
    'total_amount', v_order.total_amount,
    'tracking_number', v_order.tracking_number,
    'courier_name', v_order.courier_name,
    'payment_received_at', v_order.payment_received_at,
    'packed_at', v_order.packed_at,
    'dispatched_at', v_order.dispatched_at,
    'delivered_at', v_order.delivered_at,
    'created_at', v_order.created_at,
    'items', v_items,
    'history', v_history
  );
END;
$$;

-- ============================================================================
-- SUPABASE STORAGE BUCKET & POLICIES ('product-images')
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
  SET public = TRUE,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DROP POLICY IF EXISTS "Public view product images" ON storage.objects;
CREATE POLICY "Public view product images" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admins upload product images" ON storage.objects;
CREATE POLICY "Admins upload product images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins update product images" ON storage.objects;
CREATE POLICY "Admins update product images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins delete product images" ON storage.objects;
CREATE POLICY "Admins delete product images" ON storage.objects
  FOR DELETE USING (bucket_id = 'product-images' AND public.is_admin());
