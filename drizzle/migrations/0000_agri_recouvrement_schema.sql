
CREATE TYPE public.app_role AS ENUM ('superviseur', 'chef_agence', 'charge_credit');

-- AGENCES
CREATE TABLE public.agences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agences TO authenticated;
GRANT ALL ON public.agences TO service_role;
ALTER TABLE public.agences ENABLE ROW LEVEL SECURITY;

-- CAMPAGNES
CREATE TABLE public.campagnes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL UNIQUE,
  date_debut date,
  date_fin date,
  statut text NOT NULL DEFAULT 'ACTIVE' CHECK (statut IN ('ACTIVE','CLOTUREE')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campagnes TO authenticated;
GRANT ALL ON public.campagnes TO service_role;
ALTER TABLE public.campagnes ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text,
  agence_id uuid REFERENCES public.agences(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- USER ROLES
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- HELPERS
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.user_agence(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT agence_id FROM public.profiles WHERE id = _user_id
$$;

CREATE OR REPLACE FUNCTION public.can_access_agence(_agence_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'superviseur')
    OR (
      (public.has_role(auth.uid(), 'chef_agence') OR public.has_role(auth.uid(), 'charge_credit'))
      AND _agence_id IS NOT NULL
      AND _agence_id = public.user_agence(auth.uid())
    )
$$;

CREATE OR REPLACE FUNCTION public.can_manage_agence(_agence_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'superviseur')
    OR (
      public.has_role(auth.uid(), 'chef_agence')
      AND _agence_id IS NOT NULL
      AND _agence_id = public.user_agence(auth.uid())
    )
$$;

-- POLICIES: agences
CREATE POLICY "agences lisibles par membres" ON public.agences FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid()));
CREATE POLICY "agences gerees par superviseur (insert)" ON public.agences FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'superviseur'));
CREATE POLICY "agences gerees par superviseur (update)" ON public.agences FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'superviseur'));
CREATE POLICY "agences gerees par superviseur (delete)" ON public.agences FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'superviseur'));

-- POLICIES: campagnes
CREATE POLICY "campagnes lisibles par membres" ON public.campagnes FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid()));
CREATE POLICY "campagnes creees par chefs" ON public.campagnes FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'superviseur') OR public.has_role(auth.uid(), 'chef_agence'));
CREATE POLICY "campagnes modifiees par chefs" ON public.campagnes FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'superviseur') OR public.has_role(auth.uid(), 'chef_agence'));
CREATE POLICY "campagnes supprimees par superviseur" ON public.campagnes FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'superviseur'));

-- POLICIES: profiles
CREATE POLICY "voir son profil" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());
CREATE POLICY "superviseur voit tous les profils" ON public.profiles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'superviseur'));
CREATE POLICY "chef voit profils de son agence" ON public.profiles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'chef_agence') AND agence_id IS NOT NULL AND agence_id = public.user_agence(auth.uid()));
CREATE POLICY "superviseur modifie les profils" ON public.profiles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'superviseur'));

-- POLICIES: user_roles
CREATE POLICY "voir ses roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "superviseur voit les roles" ON public.user_roles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'superviseur'));
CREATE POLICY "chef voit roles de son agence" ON public.user_roles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'chef_agence') AND public.user_agence(user_id) = public.user_agence(auth.uid()));
CREATE POLICY "superviseur attribue les roles" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'superviseur'));
CREATE POLICY "superviseur retire les roles" ON public.user_roles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'superviseur'));

-- New user -> profile + first user becomes superviseur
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

  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'superviseur') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'superviseur') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- DOSSIERS
CREATE SEQUENCE public.dossier_code_seq START 1;
GRANT USAGE, SELECT ON SEQUENCE public.dossier_code_seq TO authenticated, service_role;

CREATE TABLE public.dossiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_dossier text NOT NULL UNIQUE DEFAULT ('AGR-' || lpad(nextval('public.dossier_code_seq')::text, 5, '0')),
  campagne_id uuid NOT NULL REFERENCES public.campagnes(id) ON DELETE CASCADE,
  nom_client text NOT NULL,
  telephone text,
  agence_id uuid NOT NULL REFERENCES public.agences(id) ON DELETE RESTRICT,
  charge_de_credit text NOT NULL DEFAULT '',
  montant_total numeric(14,0) NOT NULL CHECK (montant_total >= 0),
  montant_paye numeric(14,0) NOT NULL DEFAULT 0,
  reste_a_payer numeric(14,0) NOT NULL DEFAULT 0,
  date_echeance date NOT NULL,
  statut text NOT NULL DEFAULT 'EN_COURS' CHECK (statut IN ('EN_COURS','EN_RETARD','SOLDE')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dossiers_campagne_idx ON public.dossiers(campagne_id);
CREATE INDEX dossiers_agence_idx ON public.dossiers(agence_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dossiers TO authenticated;
GRANT ALL ON public.dossiers TO service_role;
ALTER TABLE public.dossiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "dossiers lisibles dans son perimetre" ON public.dossiers FOR SELECT TO authenticated
  USING (public.can_access_agence(agence_id));
CREATE POLICY "dossiers crees dans son perimetre" ON public.dossiers FOR INSERT TO authenticated
  WITH CHECK (public.can_access_agence(agence_id));
CREATE POLICY "dossiers modifies dans son perimetre" ON public.dossiers FOR UPDATE TO authenticated
  USING (public.can_access_agence(agence_id)) WITH CHECK (public.can_access_agence(agence_id));
CREATE POLICY "dossiers supprimes par chefs" ON public.dossiers FOR DELETE TO authenticated
  USING (public.can_manage_agence(agence_id));

CREATE OR REPLACE FUNCTION public.dossier_compute()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.montant_paye := COALESCE(NEW.montant_paye, 0);
    NEW.created_by := COALESCE(NEW.created_by, auth.uid());
  END IF;
  NEW.reste_a_payer := GREATEST(0, NEW.montant_total - NEW.montant_paye);
  NEW.statut := CASE
    WHEN NEW.reste_a_payer = 0 THEN 'SOLDE'
    WHEN NEW.date_echeance < CURRENT_DATE THEN 'EN_RETARD'
    ELSE 'EN_COURS'
  END;
  RETURN NEW;
END;
$$;
CREATE TRIGGER dossiers_compute BEFORE INSERT OR UPDATE ON public.dossiers
  FOR EACH ROW EXECUTE FUNCTION public.dossier_compute();

CREATE OR REPLACE FUNCTION public.can_access_dossier(_dossier_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.dossiers d WHERE d.id = _dossier_id AND public.can_access_agence(d.agence_id))
$$;
CREATE OR REPLACE FUNCTION public.can_manage_dossier(_dossier_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.dossiers d WHERE d.id = _dossier_id AND public.can_manage_agence(d.agence_id))
$$;

-- SUIVIS TERRAIN
CREATE TABLE public.suivis_terrain (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  effectue boolean NOT NULL DEFAULT false,
  date_visite date,
  sacs_mais integer NOT NULL DEFAULT 0 CHECK (sacs_mais >= 0),
  sacs_soja integer NOT NULL DEFAULT 0 CHECK (sacs_soja >= 0),
  autres_produits text,
  quantite_autres numeric(12,2) NOT NULL DEFAULT 0 CHECK (quantite_autres >= 0),
  observations text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX suivis_dossier_idx ON public.suivis_terrain(dossier_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.suivis_terrain TO authenticated;
GRANT ALL ON public.suivis_terrain TO service_role;
ALTER TABLE public.suivis_terrain ENABLE ROW LEVEL SECURITY;
CREATE POLICY "suivis lisibles" ON public.suivis_terrain FOR SELECT TO authenticated
  USING (public.can_access_dossier(dossier_id));
CREATE POLICY "suivis crees" ON public.suivis_terrain FOR INSERT TO authenticated
  WITH CHECK (public.can_access_dossier(dossier_id));
CREATE POLICY "suivis modifies" ON public.suivis_terrain FOR UPDATE TO authenticated
  USING (public.can_access_dossier(dossier_id));
CREATE POLICY "suivis supprimes par chefs" ON public.suivis_terrain FOR DELETE TO authenticated
  USING (public.can_manage_dossier(dossier_id));

-- REMBOURSEMENTS
CREATE TABLE public.remboursements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_id uuid NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  montant numeric(14,0) NOT NULL CHECK (montant > 0),
  date_paiement date NOT NULL DEFAULT CURRENT_DATE,
  mode_saisie text NOT NULL DEFAULT 'INDIVIDUEL' CHECK (mode_saisie IN ('INDIVIDUEL','IMPORT_LOT')),
  reference_lot text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX remb_dossier_idx ON public.remboursements(dossier_id);
CREATE INDEX remb_lot_idx ON public.remboursements(reference_lot);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.remboursements TO authenticated;
GRANT ALL ON public.remboursements TO service_role;
ALTER TABLE public.remboursements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "remboursements lisibles" ON public.remboursements FOR SELECT TO authenticated
  USING (public.can_access_dossier(dossier_id));
CREATE POLICY "remboursements saisis" ON public.remboursements FOR INSERT TO authenticated
  WITH CHECK (public.can_access_dossier(dossier_id));
CREATE POLICY "remboursements annules par chefs" ON public.remboursements FOR DELETE TO authenticated
  USING (public.can_manage_dossier(dossier_id));

CREATE OR REPLACE FUNCTION public.sync_montant_paye()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  _id := COALESCE(NEW.dossier_id, OLD.dossier_id);
  UPDATE public.dossiers d
     SET montant_paye = COALESCE((SELECT SUM(r.montant) FROM public.remboursements r WHERE r.dossier_id = _id), 0)
   WHERE d.id = _id;
  IF TG_OP = 'UPDATE' AND OLD.dossier_id <> NEW.dossier_id THEN
    UPDATE public.dossiers d
       SET montant_paye = COALESCE((SELECT SUM(r.montant) FROM public.remboursements r WHERE r.dossier_id = OLD.dossier_id), 0)
     WHERE d.id = OLD.dossier_id;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER remboursements_sync AFTER INSERT OR UPDATE OR DELETE ON public.remboursements
  FOR EACH ROW EXECUTE FUNCTION public.sync_montant_paye();

-- VUE dossiers enrichie (respecte les règles d'accès de l'utilisateur)
CREATE VIEW public.dossiers_vue WITH (security_invoker = true) AS
SELECT d.*,
       a.nom AS agence_nom,
       s.id AS suivi_id,
       s.effectue AS suivi_effectue,
       s.date_visite AS suivi_date_visite,
       s.sacs_mais AS suivi_sacs_mais,
       s.sacs_soja AS suivi_sacs_soja,
       s.autres_produits AS suivi_autres_produits,
       s.quantite_autres AS suivi_quantite_autres,
       s.observations AS suivi_observations
FROM public.dossiers d
JOIN public.agences a ON a.id = d.agence_id
LEFT JOIN LATERAL (
  SELECT * FROM public.suivis_terrain st
  WHERE st.dossier_id = d.id
  ORDER BY st.effectue DESC, st.date_visite DESC NULLS LAST, st.created_at DESC
  LIMIT 1
) s ON true;
GRANT SELECT ON public.dossiers_vue TO authenticated;
GRANT SELECT ON public.dossiers_vue TO service_role;
