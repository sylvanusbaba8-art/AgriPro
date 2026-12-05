ALTER TABLE public.suivis_terrain ADD COLUMN mode_suivi text NOT NULL DEFAULT 'GLOBAL' CHECK (mode_suivi IN ('GLOBAL', 'MEMBRES'));
CREATE TABLE public.suivi_membres (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 suivi_id uuid NOT NULL REFERENCES public.suivis_terrain(id) ON DELETE CASCADE,
 membre_id uuid REFERENCES public.membres_groupement(id) ON DELETE SET NULL,
 nom text NOT NULL,
 role text NOT NULL,
 visite boolean NOT NULL DEFAULT false,
 sacs_mais integer NOT NULL DEFAULT 0 CHECK (sacs_mais >= 0),
 sacs_soja integer NOT NULL DEFAULT 0 CHECK (sacs_soja >= 0),
 autres_produits text,
 quantite_autres numeric NOT NULL DEFAULT 0 CHECK (quantite_autres >= 0 AND quantite_autres <> 'NaN'::numeric AND quantite_autres <> 'Infinity'::numeric),
 observations text,
 CHECK (visite OR (sacs_mais = 0 AND sacs_soja = 0 AND quantite_autres = 0 AND autres_produits IS NULL)),
 UNIQUE (suivi_id, membre_id)
);
GRANT SELECT ON public.suivi_membres TO authenticated;
GRANT ALL ON public.suivi_membres TO service_role;
ALTER TABLE public.suivi_membres ENABLE ROW LEVEL SECURITY;
CREATE POLICY suivi_membres_select ON public.suivi_membres FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.suivis_terrain s WHERE s.id = suivi_id AND public.can_access_dossier(s.dossier_id)));
CREATE INDEX suivi_membres_suivi_idx ON public.suivi_membres(suivi_id);
CREATE INDEX suivi_membres_membre_idx ON public.suivi_membres(membre_id);
CREATE OR REPLACE FUNCTION public.enregistrer_suivi_membres(_dossier_id uuid, _date date, _effectue boolean, _observations text, _membres jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid; _row jsonb; _member public.membres_groupement%ROWTYPE; _visited boolean;
BEGIN
 IF auth.uid() IS NULL OR NOT public.can_access_dossier(_dossier_id) THEN RAISE EXCEPTION 'Accès au dossier refusé'; END IF;
 IF _effectue IS NULL OR (_effectue AND _date IS NULL) THEN RAISE EXCEPTION 'Date de visite requise'; END IF;
 IF _membres IS NULL OR jsonb_typeof(_membres) <> 'array' THEN RAISE EXCEPTION 'Liste des membres invalide'; END IF;
 IF jsonb_array_length(_membres) = 0 THEN RAISE EXCEPTION 'Aucun membre renseigné'; END IF;
 IF (SELECT count(*) <> count(DISTINCT value->>'membre_id') FROM jsonb_array_elements(_membres)) THEN RAISE EXCEPTION 'Membre renseigné plusieurs fois'; END IF;
 IF _effectue AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(_membres) WHERE (value->>'visite')::boolean IS TRUE) THEN RAISE EXCEPTION 'Sélectionnez au moins un membre visité'; END IF;
 INSERT INTO public.suivis_terrain(dossier_id, effectue, date_visite, observations, created_by, mode_suivi)
 VALUES (_dossier_id, _effectue, CASE WHEN _effectue THEN _date ELSE NULL END, NULLIF(btrim(_observations), ''), auth.uid(), 'MEMBRES') RETURNING id INTO _id;
 FOR _row IN SELECT value FROM jsonb_array_elements(_membres) LOOP
  SELECT * INTO _member FROM public.membres_groupement WHERE id = (_row->>'membre_id')::uuid AND dossier_id = _dossier_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ce membre ne fait plus partie du groupement'; END IF;
  _visited := _effectue AND COALESCE((_row->>'visite')::boolean, false);
  INSERT INTO public.suivi_membres(suivi_id, membre_id, nom, role, visite, sacs_mais, sacs_soja, autres_produits, quantite_autres, observations)
  VALUES (_id, _member.id, _member.nom, _member.role, _visited,
   CASE WHEN _visited THEN COALESCE((_row->>'sacs_mais')::integer, 0) ELSE 0 END,
   CASE WHEN _visited THEN COALESCE((_row->>'sacs_soja')::integer, 0) ELSE 0 END,
   CASE WHEN _visited THEN NULLIF(btrim(_row->>'autres_produits'), '') ELSE NULL END,
   CASE WHEN _visited THEN COALESCE((_row->>'quantite_autres')::numeric, 0) ELSE 0 END,
   NULLIF(btrim(_row->>'observations'), ''));
 END LOOP;
 UPDATE public.suivis_terrain SET
 sacs_mais = (SELECT COALESCE(sum(sacs_mais),0) FROM public.suivi_membres WHERE suivi_id = _id),
 sacs_soja = (SELECT COALESCE(sum(sacs_soja),0) FROM public.suivi_membres WHERE suivi_id = _id),
 quantite_autres = (SELECT COALESCE(sum(quantite_autres),0) FROM public.suivi_membres WHERE suivi_id = _id),
 autres_produits = (SELECT string_agg(DISTINCT autres_produits, ', ' ORDER BY autres_produits) FROM public.suivi_membres WHERE suivi_id = _id)
 WHERE id = _id;
 RETURN _id;
END;
$$;
REVOKE ALL ON FUNCTION public.enregistrer_suivi_membres(uuid,date,boolean,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enregistrer_suivi_membres(uuid,date,boolean,text,jsonb) TO authenticated, service_role;
COMMENT ON TABLE public.suivi_membres IS 'Immutable member snapshots; written atomically with parent totals through enregistrer_suivi_membres.';