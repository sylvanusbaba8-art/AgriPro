CREATE TABLE public.ventilations_remboursements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  remboursement_id uuid NOT NULL REFERENCES public.remboursements(id) ON DELETE CASCADE,
  membre_id uuid NOT NULL REFERENCES public.membres_groupement(id) ON DELETE RESTRICT,
  montant numeric NOT NULL CHECK (montant > 0 AND montant = trunc(montant)),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (remboursement_id, membre_id)
);
GRANT SELECT ON public.ventilations_remboursements TO authenticated;
GRANT ALL ON public.ventilations_remboursements TO service_role;
ALTER TABLE public.ventilations_remboursements ENABLE ROW LEVEL SECURITY;
CREATE POLICY ventilations_select ON public.ventilations_remboursements
FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.remboursements r
  WHERE r.id = remboursement_id AND public.can_access_dossier(r.dossier_id)
));
CREATE INDEX ventilations_membre_idx ON public.ventilations_remboursements(membre_id);

CREATE FUNCTION public.ventiler_remboursement(_remboursement_id uuid, _ventilations jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _payment public.remboursements%ROWTYPE;
  _member public.membres_groupement%ROWTYPE;
  _row jsonb;
  _member_id uuid;
  _amount numeric;
  _total numeric := 0;
  _allocated numeric;
  _seen uuid[] := '{}'::uuid[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  SELECT * INTO _payment FROM public.remboursements WHERE id = _remboursement_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Versement introuvable'; END IF;
  IF NOT public.can_access_dossier(_payment.dossier_id) THEN RAISE EXCEPTION 'Accès au dossier refusé'; END IF;
  PERFORM 1 FROM public.dossiers WHERE id = _payment.dossier_id FOR UPDATE;
  IF _ventilations IS NULL OR jsonb_typeof(_ventilations) <> 'array' THEN
    RAISE EXCEPTION 'Liste des ventilations invalide';
  END IF;
  IF (SELECT count(*) <> count(DISTINCT value->>'membre_id') FROM jsonb_array_elements(_ventilations)) THEN
    RAISE EXCEPTION 'Un membre ne peut apparaître qu’une seule fois par versement';
  END IF;

  DELETE FROM public.ventilations_remboursements WHERE remboursement_id = _payment.id;

  FOR _row IN SELECT value FROM jsonb_array_elements(_ventilations) LOOP
    IF jsonb_typeof(_row) <> 'object' OR _row->>'membre_id' IS NULL OR jsonb_typeof(_row->'montant') <> 'number' THEN
      RAISE EXCEPTION 'Ventilation invalide';
    END IF;
    _member_id := (_row->>'membre_id')::uuid;
    _amount := (_row->>'montant')::numeric;
    IF _amount <= 0 OR _amount <> trunc(_amount) THEN
      RAISE EXCEPTION 'Chaque montant ventilé doit être un entier positif';
    END IF;
    IF _member_id = ANY(_seen) THEN RAISE EXCEPTION 'Un membre ne peut apparaître qu’une seule fois par versement'; END IF;
    _seen := array_append(_seen, _member_id);

    SELECT * INTO _member FROM public.membres_groupement
    WHERE id = _member_id AND dossier_id = _payment.dossier_id FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Ce membre ne fait pas partie du groupement'; END IF;

    SELECT coalesce(sum(v.montant), 0) INTO _allocated
    FROM public.ventilations_remboursements v
    JOIN public.remboursements r ON r.id = v.remboursement_id
    WHERE v.membre_id = _member_id AND r.dossier_id = _payment.dossier_id;
    IF _allocated + _amount > _member.part_credit THEN
      RAISE EXCEPTION 'La ventilation dépasse la part de crédit de %', _member.nom;
    END IF;

    _total := _total + _amount;
    IF _total > _payment.montant THEN
      RAISE EXCEPTION 'La somme ventilée dépasse le montant du versement';
    END IF;

    INSERT INTO public.ventilations_remboursements(remboursement_id, membre_id, montant, created_by)
    VALUES (_payment.id, _member_id, _amount, auth.uid());
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.ventiler_remboursement(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ventiler_remboursement(uuid, jsonb) TO authenticated, service_role;

CREATE FUNCTION public.protect_member_allocations()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND EXISTS (SELECT 1 FROM public.ventilations_remboursements WHERE membre_id = OLD.id) THEN
    RAISE EXCEPTION 'Supprimez d’abord les ventilations de remboursement de ce membre';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.part_credit < (SELECT coalesce(sum(montant), 0) FROM public.ventilations_remboursements WHERE membre_id = OLD.id) THEN
    RAISE EXCEPTION 'La part de crédit ne peut pas être inférieure aux remboursements déjà ventilés pour ce membre';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_member_allocations() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_member_allocations
BEFORE DELETE OR UPDATE OF part_credit ON public.membres_groupement
FOR EACH ROW EXECUTE FUNCTION public.protect_member_allocations();

CREATE FUNCTION public.protect_payment_allocations()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.dossier_id <> OLD.dossier_id THEN RAISE EXCEPTION 'Le dossier d’un versement ventilé ne peut pas être changé'; END IF;
  IF NEW.montant < (SELECT coalesce(sum(montant), 0) FROM public.ventilations_remboursements WHERE remboursement_id = OLD.id) THEN
    RAISE EXCEPTION 'Le versement ne peut pas être inférieur à sa ventilation déjà enregistrée';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_payment_allocations() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_payment_allocations
BEFORE UPDATE OF montant, dossier_id ON public.remboursements
FOR EACH ROW EXECUTE FUNCTION public.protect_payment_allocations();

COMMENT ON TABLE public.ventilations_remboursements IS 'Ventilation interne des versements par membre; écriture atomique exclusivement via ventiler_remboursement, sans modifier la comptabilité du dossier.';