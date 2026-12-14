-- ============================================================================
-- VILVAH BRIDAL JEWELLERY | SALEM — Data API Schema & Table Grants
-- Required when Supabase project disables auto-exposure of new public tables
-- to PostgREST roles (fixes 42501 permission denied while preserving strict RLS).
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Public storefront read access (strictly filtered by RLS to active items)
GRANT SELECT ON public.categories, public.products, public.combo_offers, public.combo_offer_items
  TO anon, authenticated;

-- Authenticated users & admins (every row filtered strictly by RLS policies)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.categories,
  public.products,
  public.combo_offers,
  public.combo_offer_items,
  public.carts,
  public.cart_items,
  public.addresses,
  public.wishlist,
  public.orders,
  public.order_items,
  public.order_status_history,
  public.payments,
  public.inventory_logs
  TO authenticated;

-- Explicit RPC permissions
GRANT EXECUTE ON FUNCTION public.create_verified_order(JSONB, JSONB, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_order_public(TEXT, TEXT)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_stock(UUID, INTEGER, TEXT)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin()
  TO authenticated;
