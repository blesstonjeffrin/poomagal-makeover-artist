-- ============================================================================
-- VILVAH BRIDAL JEWELLERY | SALEM — Scope Admin Policies Strictly to authenticated
-- Ensures anonymous visitors never evaluate public.is_admin() during catalog SELECTs.
-- ============================================================================

ALTER POLICY "Admins manage categories" ON public.categories
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage products" ON public.products
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage combos" ON public.combo_offers
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage combo items" ON public.combo_offer_items
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage orders" ON public.orders
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage order items" ON public.order_items
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage order history" ON public.order_status_history
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage payments" ON public.payments
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage inventory logs" ON public.inventory_logs
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));
