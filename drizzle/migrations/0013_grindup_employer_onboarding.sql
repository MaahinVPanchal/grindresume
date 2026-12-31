-- Employer onboarding: opt-in does not itself prove authority to recruit.
-- Apply only to dedicated, reviewed staging; no production application data.
CREATE TABLE public.grindup_employer_requests (
 owner_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 company text NOT NULL CHECK (length(trim(company)) BETWEEN 2 AND 120),
 website_url text NOT NULL CHECK (length(website_url) BETWEEN 9 AND 300 AND website_url ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+(/[^[:space:]]*)?$'),
 authority_attested boolean NOT NULL DEFAULT false CHECK(authority_attested),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','revoked')),
 created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz,
 CHECK ((status='pending' AND reviewed_at IS NULL) OR (status<>'pending' AND reviewed_at IS NOT NULL))
);
ALTER TABLE public.grindup_employer_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.grindup_employer_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.grindup_employer_requests TO authenticated;
GRANT SELECT,UPDATE ON public.grindup_employer_requests TO service_role;
CREATE POLICY grindup_employer_read_own ON public.grindup_employer_requests FOR SELECT TO authenticated USING(owner_id=auth.uid());
CREATE POLICY grindup_employer_request_own ON public.grindup_employer_requests FOR INSERT TO authenticated
 WITH CHECK(owner_id=auth.uid() AND authority_attested AND status='pending' AND reviewed_at IS NULL);
-- Approval is a deliberate operator review, not a self-service flag.
DROP POLICY grindup_publish_own ON public.grindup_roles;
CREATE POLICY grindup_publish_own ON public.grindup_roles FOR INSERT TO authenticated WITH CHECK(
 owner_id=auth.uid() AND open AND version=1 AND EXISTS(
 SELECT 1 FROM public.grindup_employer_requests e WHERE e.owner_id=auth.uid() AND e.status='approved' AND e.company=grindup_roles.company
 ));
CREATE OR REPLACE FUNCTION public.grindup_search(p_query text DEFAULT '') RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM (
 SELECT r.id,r.company,r.title,r.location,r.description,r.version,r.require_availability,r.require_statement,r.created_at,true AS employer_reviewed
 FROM public.grindup_roles r JOIN public.grindup_employer_requests e ON e.owner_id=r.owner_id AND e.status='approved' AND e.company=r.company
 WHERE r.open AND length(coalesce(p_query,''))<=80
 AND (coalesce(p_query,'')='' OR position(lower(p_query) in lower(r.title||' '||r.company||' '||r.location))>0)
 ORDER BY r.created_at DESC LIMIT 20) r
$$;
CREATE OR REPLACE FUNCTION public.grindup_schema(p_role uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('id',r.id,'company',r.company,'title',r.title,'location',r.location,'version',r.version,
 'require_availability',r.require_availability,'require_statement',r.require_statement,
 'destination','Operator-reviewed employer account that published this role','employer_verified',true,'employer_reviewed',true)
 FROM public.grindup_roles r JOIN public.grindup_employer_requests e ON e.owner_id=r.owner_id AND e.status='approved' AND e.company=r.company
 WHERE r.id=p_role AND r.open
$$;
-- Check on both grant issuance and actual insert. Lock the approved employer
-- record during write, so revocation and a new application cannot race.
CREATE FUNCTION public.grindup_require_approved_employer() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM 1 FROM public.grindup_roles r JOIN public.grindup_employer_requests e ON e.owner_id=r.owner_id AND e.company=r.company
 WHERE r.id=NEW.role_id AND r.open AND e.status='approved' FOR SHARE OF e;
 IF NOT FOUND THEN RAISE EXCEPTION 'Employer unavailable or not approved'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.grindup_require_approved_employer() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER grindup_active_employer_grant BEFORE INSERT ON public.grindup_grants FOR EACH ROW EXECUTE FUNCTION public.grindup_require_approved_employer();
CREATE TRIGGER grindup_active_employer_application BEFORE INSERT ON public.grindup_applications FOR EACH ROW EXECUTE FUNCTION public.grindup_require_approved_employer();
