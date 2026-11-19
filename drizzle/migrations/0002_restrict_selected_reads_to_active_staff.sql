CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles r ON r.user_id = p.id
    WHERE p.id = auth.uid()
      AND p.ativo = true
      AND r.role IN ('admin'::public.app_role, 'gerencia'::public.app_role, 'funcionario'::public.app_role)
  );
$$;
REVOKE ALL ON FUNCTION public.is_active_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO authenticated, service_role;
COMMENT ON FUNCTION public.is_active_staff() IS 'Read access to shared supermarket records requires an active employee profile and a protected assigned role; takes no caller-supplied identity.';

ALTER POLICY "Produtos visíveis" ON public.produtos TO authenticated USING ((SELECT public.is_active_staff()));
ALTER POLICY "Setores visíveis" ON public.setores TO authenticated USING ((SELECT public.is_active_staff()));
ALTER POLICY "Lotes visíveis" ON public.lotes TO authenticated USING ((SELECT public.is_active_staff()));
ALTER POLICY "Perfis visíveis" ON public.profiles TO authenticated USING ((SELECT public.is_active_staff()));
ALTER POLICY "Providências visíveis" ON public.providencias TO authenticated USING ((SELECT public.is_active_staff()));
ALTER POLICY "Alertas visíveis" ON public.alertas TO authenticated USING ((SELECT public.is_active_staff()));
ALTER POLICY "Config visível" ON public.configuracoes TO authenticated USING ((SELECT public.is_active_staff()));