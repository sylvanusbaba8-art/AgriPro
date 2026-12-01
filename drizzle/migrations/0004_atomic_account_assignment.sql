CREATE OR REPLACE FUNCTION public.assign_user_access(_user_id uuid, _role public.app_role, _agence_ids uuid[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
 IF NOT public.is_super_admin(auth.uid()) THEN RAISE EXCEPTION 'Accès réservé au Super Admin' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.profiles WHERE id = _user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Compte introuvable'; END IF;
 IF public.is_super_admin(_user_id) OR _role = 'super_admin' THEN RAISE EXCEPTION 'Le compte suprême ne peut pas être modifié'; END IF;
 SELECT count(DISTINCT a) INTO n FROM unnest(coalesce(_agence_ids, ARRAY[]::uuid[])) a;
 IF _role IS NOT NULL THEN
  IF _role = 'superviseur' AND n < 1 THEN RAISE EXCEPTION 'Sélectionnez au moins une agence'; END IF;
  IF _role <> 'superviseur' AND n <> 1 THEN RAISE EXCEPTION 'Sélectionnez une seule agence'; END IF;
  IF (SELECT count(*) FROM public.agences WHERE id = ANY(_agence_ids)) <> n THEN RAISE EXCEPTION 'Agence invalide'; END IF;
 END IF;
 DELETE FROM public.user_roles WHERE user_id = _user_id;
 DELETE FROM public.user_agences WHERE user_id = _user_id;
 UPDATE public.profiles SET agence_id = CASE WHEN _role IS NOT NULL AND _role <> 'superviseur' THEN _agence_ids[1] ELSE NULL END WHERE id = _user_id;
 IF _role IS NOT NULL THEN
  INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, _role);
  IF _role = 'superviseur' THEN INSERT INTO public.user_agences(user_id, agence_id) SELECT _user_id, a FROM (SELECT DISTINCT unnest(_agence_ids) a) s; END IF;
 END IF;
END; $$;
REVOKE ALL ON FUNCTION public.assign_user_access(uuid, public.app_role, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_user_access(uuid, public.app_role, uuid[]) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.can_access_dossier_row(_agence_id uuid, _charge_de_credit text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public.can_access_agence(_agence_id) AND (public.is_super_admin(auth.uid()) OR public.has_role(auth.uid(), 'superviseur') OR public.has_role(auth.uid(), 'chef_agence') OR public.has_role(auth.uid(), 'charge_recouvrement') OR (public.has_role(auth.uid(), 'charge_credit') AND lower(btrim(_charge_de_credit)) = lower(btrim(coalesce(public.user_full_name(auth.uid()), '')))))
$$;