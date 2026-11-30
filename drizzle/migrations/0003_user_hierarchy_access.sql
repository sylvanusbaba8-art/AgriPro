CREATE TABLE public.user_agences (
  user_id uuid NOT NULL,
  agence_id uuid NOT NULL REFERENCES public.agences(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, agence_id)
);
CREATE INDEX user_agences_agence_idx ON public.user_agences (agence_id);
GRANT SELECT, INSERT, DELETE ON public.user_agences TO authenticated;
GRANT ALL ON public.user_agences TO service_role;
ALTER TABLE public.user_agences ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'super_admin')
$$;

CREATE OR REPLACE FUNCTION public.user_full_name(_user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT full_name FROM public.profiles WHERE id = _user_id
$$;

CREATE POLICY "user_agences lisibles" ON public.user_agences FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_super_admin((select auth.uid()))));
CREATE POLICY "user_agences attribuees par super admin" ON public.user_agences FOR INSERT TO authenticated
  WITH CHECK ((select public.is_super_admin((select auth.uid()))));
CREATE POLICY "user_agences retirees par super admin" ON public.user_agences FOR DELETE TO authenticated
  USING ((select public.is_super_admin((select auth.uid()))));

CREATE OR REPLACE FUNCTION public.can_access_agence(_agence_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin(auth.uid())
    OR (public.has_role(auth.uid(), 'superviseur')
        AND EXISTS (SELECT 1 FROM public.user_agences ua WHERE ua.user_id = auth.uid() AND ua.agence_id = _agence_id))
    OR ((public.has_role(auth.uid(), 'chef_agence') OR public.has_role(auth.uid(), 'charge_recouvrement') OR public.has_role(auth.uid(), 'charge_credit'))
        AND _agence_id IS NOT NULL AND _agence_id = public.user_agence(auth.uid()))
$$;

CREATE OR REPLACE FUNCTION public.can_access_dossier_row(_agence_id uuid, _charge_de_credit text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_access_agence(_agence_id)
    AND (NOT public.has_role(auth.uid(), 'charge_credit')
         OR lower(btrim(_charge_de_credit)) = lower(btrim(coalesce(public.user_full_name(auth.uid()), ''))))
$$;

CREATE OR REPLACE FUNCTION public.can_manage_agence(_agence_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin(auth.uid())
    OR (public.has_role(auth.uid(), 'superviseur')
        AND EXISTS (SELECT 1 FROM public.user_agences ua WHERE ua.user_id = auth.uid() AND ua.agence_id = _agence_id))
    OR (public.has_role(auth.uid(), 'chef_agence') AND _agence_id IS NOT NULL AND _agence_id = public.user_agence(auth.uid()))
$$;

CREATE OR REPLACE FUNCTION public.can_access_dossier(_dossier_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.dossiers d WHERE d.id = _dossier_id AND public.can_access_dossier_row(d.agence_id, d.charge_de_credit))
$$;

DROP POLICY "dossiers crees dans son perimetre" ON public.dossiers;
DROP POLICY "dossiers lisibles dans son perimetre" ON public.dossiers;
DROP POLICY "dossiers modifies dans son perimetre" ON public.dossiers;
CREATE POLICY "dossiers crees dans son perimetre" ON public.dossiers FOR INSERT TO authenticated
  WITH CHECK (public.can_access_dossier_row(agence_id, charge_de_credit));
CREATE POLICY "dossiers lisibles dans son perimetre" ON public.dossiers FOR SELECT TO authenticated
  USING (public.can_access_dossier_row(agence_id, charge_de_credit));
CREATE POLICY "dossiers modifies dans son perimetre" ON public.dossiers FOR UPDATE TO authenticated
  USING (public.can_access_dossier_row(agence_id, charge_de_credit))
  WITH CHECK (public.can_access_dossier_row(agence_id, charge_de_credit));

DROP POLICY "agences gerees par superviseur (delete)" ON public.agences;
DROP POLICY "agences gerees par superviseur (insert)" ON public.agences;
DROP POLICY "agences gerees par superviseur (update)" ON public.agences;
CREATE POLICY "agences gerees par super admin (delete)" ON public.agences FOR DELETE TO authenticated USING ((select public.is_super_admin((select auth.uid()))));
CREATE POLICY "agences gerees par super admin (insert)" ON public.agences FOR INSERT TO authenticated WITH CHECK ((select public.is_super_admin((select auth.uid()))));
CREATE POLICY "agences gerees par super admin (update)" ON public.agences FOR UPDATE TO authenticated USING ((select public.is_super_admin((select auth.uid()))));

DROP POLICY "campagnes creees par chefs" ON public.campagnes;
DROP POLICY "campagnes modifiees par chefs" ON public.campagnes;
DROP POLICY "campagnes supprimees par superviseur" ON public.campagnes;
CREATE POLICY "campagnes creees par chefs" ON public.campagnes FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin(auth.uid()) OR public.has_role(auth.uid(), 'superviseur') OR public.has_role(auth.uid(), 'chef_agence'));
CREATE POLICY "campagnes modifiees par chefs" ON public.campagnes FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid()) OR public.has_role(auth.uid(), 'superviseur') OR public.has_role(auth.uid(), 'chef_agence'));
CREATE POLICY "campagnes supprimees par super admin" ON public.campagnes FOR DELETE TO authenticated
  USING ((select public.is_super_admin((select auth.uid()))));

DROP POLICY "superviseur modifie les profils" ON public.profiles;
DROP POLICY "superviseur voit tous les profils" ON public.profiles;
CREATE POLICY "super admin modifie les profils" ON public.profiles FOR UPDATE TO authenticated USING ((select public.is_super_admin((select auth.uid()))));
CREATE POLICY "super admin voit tous les profils" ON public.profiles FOR SELECT TO authenticated USING ((select public.is_super_admin((select auth.uid()))));

DROP POLICY "superviseur attribue les roles" ON public.user_roles;
DROP POLICY "superviseur retire les roles" ON public.user_roles;
DROP POLICY "superviseur voit les roles" ON public.user_roles;
CREATE POLICY "super admin attribue les roles" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK ((select public.is_super_admin((select auth.uid()))) AND role <> 'super_admin');
CREATE POLICY "super admin retire les roles" ON public.user_roles FOR DELETE TO authenticated
  USING ((select public.is_super_admin((select auth.uid()))) AND role <> 'super_admin');
CREATE POLICY "super admin voit les roles" ON public.user_roles FOR SELECT TO authenticated
  USING ((select public.is_super_admin((select auth.uid()))));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), NULLIF(NEW.raw_user_meta_data->>'name', ''), split_part(NEW.email, '@', 1), ''),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;

  IF lower(NEW.email) = 'sylvanusbaba8@gmail.com'
     AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'super_admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'super_admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DELETE FROM public.user_roles ur USING public.profiles p
  WHERE p.id = ur.user_id AND lower(p.email) = 'sylvanusbaba8@gmail.com';
INSERT INTO public.user_roles (user_id, role)
  SELECT id, 'super_admin' FROM public.profiles WHERE lower(email) = 'sylvanusbaba8@gmail.com';