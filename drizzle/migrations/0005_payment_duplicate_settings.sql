CREATE TABLE public.app_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  delai_doublon_jours integer NOT NULL DEFAULT 7 CHECK (delai_doublon_jours BETWEEN 0 AND 365),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "parametres lisibles par membres" ON public.app_settings FOR SELECT TO authenticated USING ((select public.has_any_role((select auth.uid()))));
CREATE POLICY "parametres modifies par super admin" ON public.app_settings FOR UPDATE TO authenticated USING ((select public.is_super_admin((select auth.uid())))) WITH CHECK ((select public.is_super_admin((select auth.uid()))));
INSERT INTO public.app_settings (id) VALUES (true);