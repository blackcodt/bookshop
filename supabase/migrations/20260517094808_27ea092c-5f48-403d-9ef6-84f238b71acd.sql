
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.current_role_rank() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
-- has_any_admin stays public (needed for first-launch bootstrap UI)
