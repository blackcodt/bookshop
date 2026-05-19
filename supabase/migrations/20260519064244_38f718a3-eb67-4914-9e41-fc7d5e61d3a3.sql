-- Fix: grant EXECUTE so RLS policies that call has_role() actually work for signed-in users
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_role_rank() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_any_admin() TO authenticated, anon;

-- Add per-customer-type default prices to styles
ALTER TABLE public.styles
  ADD COLUMN IF NOT EXISTS default_price_child INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS default_price_juvenile INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS default_price_adult INTEGER NOT NULL DEFAULT 0;