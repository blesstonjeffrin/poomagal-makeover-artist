-- ============================================================================
-- VILVAH BRIDAL JEWELLERY | SALEM — Fix Admin Role Escalation Trigger
-- Migration: 20261214133500_vilvah_fix_role_escalation.sql
-- Replaces SECURITY DEFINER trigger (where current_user evaluated to 'postgres')
-- with SECURITY INVOKER so client PostgREST roles ('anon'/'authenticated') and
-- JWT claim roles cannot modify profiles.role under any circumstances.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_jwt_role TEXT := COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '')
  );
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF v_jwt_role = 'service_role' THEN
      RETURN NEW;
    END IF;

    IF v_jwt_role IN ('anon', 'authenticated')
       OR current_user IN ('anon', 'authenticated')
       OR (SELECT auth.uid()) IS NOT NULL
       OR current_user NOT IN ('postgres', 'supabase_admin') THEN
      RAISE EXCEPTION 'Unauthorized: role cannot be modified from client requests.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_profile_role_escalation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
