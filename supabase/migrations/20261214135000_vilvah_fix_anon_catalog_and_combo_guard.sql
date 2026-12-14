-- ============================================================================
-- VILVAH BRIDAL JEWELLERY | SALEM — Anon Catalog RLS Separation & Combo Guard
-- Fixes 42501 permission denied for function is_admin on anon storefront reads,
-- and prevents ordering combo offers that have zero active component items.
-- ============================================================================

-- 1. Separate anon SELECT policies (never calling is_admin()) from authenticated SELECT policies
ALTER POLICY "Public read active categories" ON public.categories
  TO authenticated
  USING (is_active = TRUE OR (SELECT public.is_admin()));

CREATE POLICY "Anon read active categories" ON public.categories
  FOR SELECT TO anon
  USING (is_active = TRUE);

ALTER POLICY "Public read active products" ON public.products
  TO authenticated
  USING (is_active = TRUE OR (SELECT public.is_admin()));

CREATE POLICY "Anon read active products" ON public.products
  FOR SELECT TO anon
  USING (is_active = TRUE);

ALTER POLICY "Public read active combos" ON public.combo_offers
  TO authenticated
  USING (is_active = TRUE OR (SELECT public.is_admin()));

CREATE POLICY "Anon read active combos" ON public.combo_offers
  FOR SELECT TO anon
  USING (is_active = TRUE);

ALTER POLICY "Public read combo items" ON public.combo_offer_items
  TO authenticated
  USING (
    (SELECT public.is_admin()) OR EXISTS (
      SELECT 1 FROM public.combo_offers c
      WHERE c.id = combo_id AND c.is_active = TRUE
    )
  );

CREATE POLICY "Anon read combo items" ON public.combo_offer_items
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.combo_offers c
      WHERE c.id = combo_id AND c.is_active = TRUE
    )
  );

-- 2. Harden create_verified_order against empty/0-value combo_offers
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

      IF v_combo_ind <= 0 THEN
        RAISE EXCEPTION 'Combo offer "%" has no active ornaments configured.', v_combo.name;
      END IF;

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

  INSERT INTO public.payments (
    order_id, user_id, payment_gateway, amount, payment_status, payment_method
  ) VALUES (
    v_order_id, v_user_id, CASE WHEN v_pay_method = 'cod' THEN 'cod' ELSE 'razorpay' END,
    v_total, 'Pending', v_pay_method
  );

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
