-- ============================================================================
-- VILVAH BRIDAL JEWELLERY | SALEM — Security & Performance Hardening Migration
-- Resolves Supabase Advisors: auth_rls_initplan, multiple_permissive_policies,
-- unindexed_foreign_keys, and SECURITY DEFINER function EXECUTE privileges.
-- ============================================================================

-- 1. Add covering indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_cart_items_combo ON public.cart_items (combo_id) WHERE combo_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cart_items_product ON public.cart_items (product_id) WHERE product_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_combo_offer_items_product ON public.combo_offer_items (product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_created_by ON public.inventory_logs (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_order_items_product ON public.order_items (product_id) WHERE product_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_order_history_updated_by ON public.order_status_history (updated_by) WHERE updated_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_user ON public.payments (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wishlist_product ON public.wishlist (product_id);

-- 2. Restrict SECURITY DEFINER trigger helpers from direct API execution
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_profile_role_escalation() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.admin_adjust_stock(UUID, INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_stock(UUID, INTEGER, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- 3. Optimize RLS policies with (select auth.uid()) and single permissive policy per action

-- profiles
DROP POLICY IF EXISTS "Users read own profile or admin reads all" ON public.profiles;
CREATE POLICY "Users read own profile or admin reads all" ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS "Users update own profile or admin updates all" ON public.profiles;
CREATE POLICY "Users update own profile or admin updates all" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id OR (SELECT public.is_admin()))
  WITH CHECK ((SELECT auth.uid()) = id OR (SELECT public.is_admin()));

-- categories
DROP POLICY IF EXISTS "Public read active categories" ON public.categories;
CREATE POLICY "Public read active categories" ON public.categories
  FOR SELECT
  USING (is_active = TRUE OR ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin())));

DROP POLICY IF EXISTS "Admins manage categories" ON public.categories;
DROP POLICY IF EXISTS "Admins insert categories" ON public.categories;
CREATE POLICY "Admins insert categories" ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins update categories" ON public.categories;
CREATE POLICY "Admins update categories" ON public.categories
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins delete categories" ON public.categories;
CREATE POLICY "Admins delete categories" ON public.categories
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- products
DROP POLICY IF EXISTS "Public read active products" ON public.products;
CREATE POLICY "Public read active products" ON public.products
  FOR SELECT
  USING (is_active = TRUE OR ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin())));

DROP POLICY IF EXISTS "Admins manage products" ON public.products;
DROP POLICY IF EXISTS "Admins insert products" ON public.products;
CREATE POLICY "Admins insert products" ON public.products
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins update products" ON public.products;
CREATE POLICY "Admins update products" ON public.products
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins delete products" ON public.products;
CREATE POLICY "Admins delete products" ON public.products
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- combo_offers
DROP POLICY IF EXISTS "Public read active combos" ON public.combo_offers;
CREATE POLICY "Public read active combos" ON public.combo_offers
  FOR SELECT
  USING (is_active = TRUE OR ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin())));

DROP POLICY IF EXISTS "Admins manage combos" ON public.combo_offers;
DROP POLICY IF EXISTS "Admins insert combos" ON public.combo_offers;
CREATE POLICY "Admins insert combos" ON public.combo_offers
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins update combos" ON public.combo_offers;
CREATE POLICY "Admins update combos" ON public.combo_offers
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins delete combos" ON public.combo_offers;
CREATE POLICY "Admins delete combos" ON public.combo_offers
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- combo_offer_items
DROP POLICY IF EXISTS "Public read combo items" ON public.combo_offer_items;
CREATE POLICY "Public read combo items" ON public.combo_offer_items
  FOR SELECT
  USING (
    ((SELECT auth.uid()) IS NOT NULL AND (SELECT public.is_admin()))
    OR EXISTS (
      SELECT 1 FROM public.combo_offers c
      WHERE c.id = combo_id AND c.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "Admins manage combo items" ON public.combo_offer_items;
DROP POLICY IF EXISTS "Admins insert combo items" ON public.combo_offer_items;
CREATE POLICY "Admins insert combo items" ON public.combo_offer_items
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins update combo items" ON public.combo_offer_items;
CREATE POLICY "Admins update combo items" ON public.combo_offer_items
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins delete combo items" ON public.combo_offer_items;
CREATE POLICY "Admins delete combo items" ON public.combo_offer_items
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- carts & cart_items
DROP POLICY IF EXISTS "Users manage own cart" ON public.carts;
CREATE POLICY "Users manage own cart" ON public.carts
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own cart items" ON public.cart_items;
CREATE POLICY "Users manage own cart items" ON public.cart_items
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid()))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid()))
  );

-- addresses
DROP POLICY IF EXISTS "Users manage own addresses" ON public.addresses;
CREATE POLICY "Users manage own addresses" ON public.addresses
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT public.is_admin()))
  WITH CHECK ((SELECT auth.uid()) = user_id OR (SELECT public.is_admin()));

-- wishlist
DROP POLICY IF EXISTS "Users manage own wishlist" ON public.wishlist;
CREATE POLICY "Users manage own wishlist" ON public.wishlist
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- orders
DROP POLICY IF EXISTS "Customers view own orders; admins view all" ON public.orders;
CREATE POLICY "Customers view own orders; admins view all" ON public.orders
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins manage orders" ON public.orders;
DROP POLICY IF EXISTS "Admins insert orders" ON public.orders;
CREATE POLICY "Admins insert orders" ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins update orders" ON public.orders;
CREATE POLICY "Admins update orders" ON public.orders
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins delete orders" ON public.orders;
CREATE POLICY "Admins delete orders" ON public.orders
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- order_items
DROP POLICY IF EXISTS "Customers view own order items; admins manage" ON public.order_items;
CREATE POLICY "Customers view own order items; admins manage" ON public.order_items
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin()) OR EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Admins manage order items" ON public.order_items;
DROP POLICY IF EXISTS "Admins insert order items" ON public.order_items;
CREATE POLICY "Admins insert order items" ON public.order_items
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins update order items" ON public.order_items;
CREATE POLICY "Admins update order items" ON public.order_items
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins delete order items" ON public.order_items;
CREATE POLICY "Admins delete order items" ON public.order_items
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- order_status_history
DROP POLICY IF EXISTS "Customers view own order history; admins manage" ON public.order_status_history;
CREATE POLICY "Customers view own order history; admins manage" ON public.order_status_history
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin()) OR EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Admins manage order history" ON public.order_status_history;
DROP POLICY IF EXISTS "Admins insert order history" ON public.order_status_history;
CREATE POLICY "Admins insert order history" ON public.order_status_history
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins update order history" ON public.order_status_history;
CREATE POLICY "Admins update order history" ON public.order_status_history
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins delete order history" ON public.order_status_history;
CREATE POLICY "Admins delete order history" ON public.order_status_history
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- payments
DROP POLICY IF EXISTS "Customers view own payments; admins manage" ON public.payments;
CREATE POLICY "Customers view own payments; admins manage" ON public.payments
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins manage payments" ON public.payments;
DROP POLICY IF EXISTS "Admins insert payments" ON public.payments;
CREATE POLICY "Admins insert payments" ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins update payments" ON public.payments;
CREATE POLICY "Admins update payments" ON public.payments
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins delete payments" ON public.payments;
CREATE POLICY "Admins delete payments" ON public.payments
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

-- inventory_logs
DROP POLICY IF EXISTS "Admins manage inventory logs" ON public.inventory_logs;
CREATE POLICY "Admins manage inventory logs" ON public.inventory_logs
  FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));
