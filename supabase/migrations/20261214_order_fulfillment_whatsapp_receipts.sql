-- Migration: Order 4-Stage Fulfillment, Canonical PDF Receipts & WhatsApp Click-to-Chat Tracking
-- Target Project: VILVAH BRIDAL JEWELLERY | SALEM
-- Safe, non-destructive additive schema extension when connecting Supabase Postgres.

ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS payment_received_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS packed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS dispatched_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS tracking_number TEXT NULL,
  ADD COLUMN IF NOT EXISTS courier_name TEXT NULL,
  ADD COLUMN IF NOT EXISTS receipt_number TEXT NULL,
  ADD COLUMN IF NOT EXISTS receipt_generated_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS receipt_file_path TEXT NULL,
  ADD COLUMN IF NOT EXISTS notification_tracking_information JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Ensure one canonical receipt number per paid order
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_receipt_number_unique
  ON public.orders (receipt_number)
  WHERE receipt_number IS NOT NULL;

-- Performance index for admin order stage filtering
CREATE INDEX IF NOT EXISTS idx_orders_fulfillment_timestamps
  ON public.orders (payment_received_at, packed_at, dispatched_at, delivered_at);

-- Preserve strict Row Level Security: only authenticated admin role may mutate fulfillment or receipt columns.
-- Customer read-only access stays scoped to auth.uid() = customer_user_id with no update privileges.
ALTER TABLE IF EXISTS public.orders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'orders') THEN
    DROP POLICY IF EXISTS "Admin full order fulfillment management" ON public.orders;
    CREATE POLICY "Admin full order fulfillment management"
      ON public.orders
      FOR ALL
      USING ((auth.jwt() ->> 'role') = 'admin' OR auth.role() = 'service_role')
      WITH CHECK ((auth.jwt() ->> 'role') = 'admin' OR auth.role() = 'service_role');
  END IF;
END $$;
