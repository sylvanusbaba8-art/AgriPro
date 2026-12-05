CREATE TABLE public.membres_groupement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  nom text NOT NULL,
  telephone text,
  role text NOT NULL DEFAULT 'Membre' CHECK (role IN ('Président', 'Secrétaire', 'Trésorier', 'Membre')),
  part_credit numeric NOT NULL DEFAULT 0 CHECK (part_credit >= 0 AND part_credit = trunc(part_credit)),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(trim(nom)) > 0)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.membres_groupement TO authenticated;
GRANT ALL ON public.membres_groupement TO service_role;
ALTER TABLE public.membres_groupement ENABLE ROW LEVEL SECURITY;
CREATE POLICY membres_select ON public.membres_groupement FOR SELECT TO authenticated USING (public.can_access_dossier(dossier_id));
CREATE POLICY membres_insert ON public.membres_groupement FOR INSERT TO authenticated WITH CHECK (public.can_access_dossier(dossier_id));
CREATE POLICY membres_update ON public.membres_groupement FOR UPDATE TO authenticated USING (public.can_access_dossier(dossier_id)) WITH CHECK (public.can_access_dossier(dossier_id));
CREATE POLICY membres_delete ON public.membres_groupement FOR DELETE TO authenticated USING (public.can_access_dossier(dossier_id));
CREATE INDEX membres_groupement_dossier_id_idx ON public.membres_groupement(dossier_id, created_at);
CREATE FUNCTION public.validate_member_credit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE total_credit numeric; assigned_credit numeric;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.dossier_id <> OLD.dossier_id THEN
    RAISE EXCEPTION 'Le dossier du membre ne peut pas être changé';
  END IF;
  SELECT montant_total INTO total_credit FROM public.dossiers WHERE id = NEW.dossier_id FOR UPDATE;
  SELECT coalesce(sum(part_credit), 0) INTO assigned_credit FROM public.membres_groupement WHERE dossier_id = NEW.dossier_id AND id <> NEW.id;
  IF assigned_credit + NEW.part_credit > total_credit THEN
    RAISE EXCEPTION 'Les parts des membres dépassent le crédit total du groupement';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_member_credit() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER validate_member_credit BEFORE INSERT OR UPDATE ON public.membres_groupement FOR EACH ROW EXECUTE FUNCTION public.validate_member_credit();
CREATE FUNCTION public.validate_dossier_member_credit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.montant_total < (SELECT coalesce(sum(part_credit), 0) FROM public.membres_groupement WHERE dossier_id = NEW.id) THEN
    RAISE EXCEPTION 'Le crédit total ne peut pas être inférieur aux parts déjà attribuées aux membres';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_dossier_member_credit() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER validate_dossier_member_credit BEFORE UPDATE OF montant_total ON public.dossiers FOR EACH ROW EXECUTE FUNCTION public.validate_dossier_member_credit();