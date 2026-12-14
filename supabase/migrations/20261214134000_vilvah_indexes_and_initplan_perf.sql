-- ============================================================================
-- VILVAH BRIDAL JEWELLERY | SALEM — Indexes, Privilege Revocations & RLS InitPlan
-- Non-destructive migration (uses CREATE INDEX IF NOT EXISTS, REVOKE/GRANT, ALTER POLICY)
-- ============================================================================

-- 1. Covering indexes for all unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_cart_items_combo ON public.cart_items (combo_id) WHERE combo_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cart_items_product ON public.cart_items (product_id) WHERE product_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_combo_offer_items_product ON public.combo_offer_items (product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_created_by ON public.inventory_logs (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_order_items_product ON public.order_items (product_id) WHERE product_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_order_history_updated_by ON public.order_status_history (updated_by) WHERE updated_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_user ON public.payments (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wishlist_product ON public.wishlist (product_id);

-- 2. Restrict SECURITY DEFINER trigger & admin helpers
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_profile_role_escalation() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.admin_adjust_stock(UUID, INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_stock(UUID, INTEGER, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- 3. In-place RLS InitPlan optimization via ALTER POLICY (zero DROP statements)
ALTER POLICY "Users read own profile or admin reads all" ON public.profiles
  TO authenticated
  USING ((SELECT auth.uid()) = id OR (SELECT public.is_admin()));

ALTER POLICY "Users update own profile or admin updates all" ON public.profiles
  TO authenticated
  USING ((SELECT auth.uid()) = id OR (SELECT public.is_admin()))
  WITH CHECK ((SELECT auth.uid()) = id OR (SELECT public.is_admin()));

ALTER POLICY "Public read active categories" ON public.categories
  USING (is_active = TRUE OR ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin())));

ALTER POLICY "Public read active products" ON public.products
  USING (is_active = TRUE OR ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin())));

ALTER POLICY "Public read active combos" ON public.combo_offers
  USING (is_active = TRUE OR ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin())));

ALTER POLICY "Public read combo items" ON public.combo_offer_items
  USING (
    ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin()))
    OR EXISTS (
      SELECT 1 FROM public.combo_offers c
      WHERE c.id = combo_id AND c.is_active = TRUE
    )
  );

ALTER POLICY "Users manage own cart" ON public.carts
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

ALTER POLICY "Users manage own cart items" ON public.cart_items
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid()))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid()))
  );

ALTER POLICY "Users manage own addresses" ON public.addresses
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT public.is_admin()))
  WITH CHECK ((SELECT auth.uid()) = user_id OR (SELECT public.is_admin()));

ALTER POLICY "Users manage own wishlist" ON public.wishlist
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

ALTER POLICY "Customers view own orders; admins view all" ON public.orders
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT public.is_admin()));

ALTER POLICY "Customers view own order items; admins manage" ON public.order_items
  TO authenticated
  USING (
    (SELECT public.is_admin()) OR EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid())
    )
  );

ALTER POLICY "Customers view own order history; admins manage" ON public.order_status_history
  TO authenticated
  USING (
    (SELECT public.is_admin()) OR EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid())
    )
  );

ALTER POLICY "Customers view own payments; admins manage" ON public.payments
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT public.is_admin()));
