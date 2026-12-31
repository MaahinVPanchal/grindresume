-- Opt-in employer-owned application data. No production migration is applied here.
CREATE TABLE public.grindup_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 company text NOT NULL CHECK (length(company) BETWEEN 2 AND 120),
 title text NOT NULL CHECK (length(title) BETWEEN 2 AND 160),
 location text NOT NULL CHECK (length(location) BETWEEN 2 AND 160),
 description text NOT NULL CHECK (length(description) BETWEEN 2 AND 3000),
 require_availability boolean NOT NULL DEFAULT true,
 require_statement boolean NOT NULL DEFAULT true,
 version integer NOT NULL DEFAULT 1 CHECK (version=1),
 open boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.grindup_applications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 role_id uuid NOT NULL REFERENCES public.grindup_roles(id) ON DELETE CASCADE,
 applicant_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 employer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 role_version integer NOT NULL,
 role_title text NOT NULL,
 company text NOT NULL,
 answers jsonb NOT NULL,
 reviewed_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(role_id,applicant_id)
);
CREATE TABLE public.grindup_grants (
 token_hash bytea PRIMARY KEY,
 role_id uuid NOT NULL REFERENCES public.grindup_roles(id) ON DELETE CASCADE,
 applicant_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 expected_version integer NOT NULL,
 answers jsonb NOT NULL,
 reviewed_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '5 minutes',
 application_id uuid REFERENCES public.grindup_applications(id) ON DELETE CASCADE
);
ALTER TABLE public.grindup_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grindup_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grindup_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.grindup_roles,public.grindup_applications,public.grindup_grants FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.grindup_roles TO authenticated;
GRANT SELECT ON public.grindup_applications TO authenticated;
CREATE POLICY grindup_own_roles ON public.grindup_roles FOR SELECT TO authenticated USING(owner_id=auth.uid());
CREATE POLICY grindup_publish_own ON public.grindup_roles FOR INSERT TO authenticated WITH CHECK(owner_id=auth.uid() AND open AND version=1);
CREATE POLICY grindup_participant_read ON public.grindup_applications FOR SELECT TO authenticated USING(applicant_id=auth.uid() OR employer_id=auth.uid());
-- Public queries project only public fields. Never expose owner IDs or applicant data.
CREATE FUNCTION public.grindup_search(p_query text DEFAULT '') RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM (
 SELECT id,company,title,location,description,version,require_availability,require_statement,created_at
 FROM public.grindup_roles WHERE open AND length(coalesce(p_query,''))<=80
 AND (coalesce(p_query,'')='' OR position(lower(p_query) in lower(title||' '||company||' '||location))>0)
 ORDER BY created_at DESC LIMIT 20) r
$$;
CREATE FUNCTION public.grindup_schema(p_role uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('id',id,'company',company,'title',title,'location',location,'version',version,
 'require_availability',require_availability,'require_statement',require_statement,
 'destination','Employer account that published this role','employer_verified',false)
 FROM public.grindup_roles WHERE id=p_role AND open
$$;
CREATE FUNCTION public.grindup_close(p_role uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 UPDATE public.grindup_roles SET open=false WHERE id=p_role AND owner_id=auth.uid();
 RETURN FOUND;
END $$;
-- Only the signed-in applicant's reviewed, explicit consent grants this single
-- immutable role/version/payload. No external agent receives a session JWT.
CREATE FUNCTION public.grindup_issue_grant(p_role uuid,p_version integer,p_answers jsonb,p_confirmed boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r public.grindup_roles%ROWTYPE; token text; applicant uuid:=auth.uid();
BEGIN
 IF applicant IS NULL OR p_confirmed IS DISTINCT FROM true THEN RAISE EXCEPTION 'Explicit applicant confirmation required'; END IF;
 SELECT * INTO r FROM public.grindup_roles WHERE id=p_role AND open FOR SHARE;
 IF NOT FOUND OR r.version IS DISTINCT FROM p_version OR r.owner_id=applicant THEN RAISE EXCEPTION 'Role unavailable or changed'; END IF;
 IF EXISTS(SELECT 1 FROM public.grindup_applications WHERE role_id=r.id AND applicant_id=applicant) THEN RAISE EXCEPTION 'Application already submitted'; END IF;
 IF jsonb_typeof(p_answers) IS DISTINCT FROM 'object' OR octet_length(p_answers::text)>5000 THEN RAISE EXCEPTION 'Invalid application'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_answers) k WHERE k NOT IN ('name','email','availability','statement')) THEN RAISE EXCEPTION 'Unexpected field'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each(p_answers) e WHERE jsonb_typeof(e.value)<>'string') THEN RAISE EXCEPTION 'Invalid field data'; END IF;
 IF coalesce(length(trim(p_answers->>'name')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(p_answers->>'email'),0) NOT BETWEEN 3 AND 254 OR (p_answers->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Name and email required'; END IF;
 IF coalesce(length(p_answers->>'availability'),0)>120 OR (r.require_availability AND coalesce(length(trim(p_answers->>'availability')),0)=0) THEN RAISE EXCEPTION 'Availability required'; END IF;
 IF coalesce(length(p_answers->>'statement'),0)>1500 OR (r.require_statement AND coalesce(length(trim(p_answers->>'statement')),0)=0) THEN RAISE EXCEPTION 'Statement required'; END IF;
 DELETE FROM public.grindup_grants WHERE expires_at<now();
 token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 INSERT INTO public.grindup_grants(token_hash,role_id,applicant_id,expected_version,answers)
 VALUES(sha256(convert_to(token,'UTF8')),r.id,applicant,p_version,p_answers);
 RETURN jsonb_build_object('grant',token,'expires_in_seconds',300,'role_id',r.id);
END $$;
-- The one-time bearer is a capability to send only the previously reviewed
-- payload, no arbitrary role, fields, session impersonation or other account.
CREATE FUNCTION public.grindup_submit(p_grant text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE g public.grindup_grants%ROWTYPE; r public.grindup_roles%ROWTYPE; a public.grindup_applications%ROWTYPE;
BEGIN
 IF p_grant IS NULL OR p_grant !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid application grant'; END IF;
 SELECT * INTO g FROM public.grindup_grants WHERE token_hash=sha256(convert_to(p_grant,'UTF8')) FOR UPDATE;
 IF NOT FOUND OR g.expires_at<now() THEN RAISE EXCEPTION 'Grant invalid or expired'; END IF;
 IF g.application_id IS NOT NULL THEN
  SELECT * INTO a FROM public.grindup_applications WHERE id=g.application_id;
  RETURN jsonb_build_object('receipt_id',a.id,'role_id',a.role_id,'company',a.company,'title',a.role_title,'submitted_at',a.created_at,'status','received','replay',true);
 END IF;
 SELECT * INTO r FROM public.grindup_roles WHERE id=g.role_id AND open FOR SHARE;
 IF NOT FOUND OR r.version<>g.expected_version THEN RAISE EXCEPTION 'Role unavailable or changed'; END IF;
 INSERT INTO public.grindup_applications(role_id,applicant_id,employer_id,role_version,role_title,company,answers,reviewed_at)
 VALUES(r.id,g.applicant_id,r.owner_id,r.version,r.title,r.company,g.answers,g.reviewed_at)
 ON CONFLICT(role_id,applicant_id) DO NOTHING RETURNING * INTO a;
 IF NOT FOUND THEN RAISE EXCEPTION 'Application already submitted'; END IF;
 -- Erase the duplicate personal data from the grant once consumed.
 UPDATE public.grindup_grants SET application_id=a.id,answers='{}'::jsonb WHERE token_hash=g.token_hash;
 RETURN jsonb_build_object('receipt_id',a.id,'role_id',a.role_id,'company',a.company,'title',a.role_title,'submitted_at',a.created_at,'status','received','replay',false);
END $$;
REVOKE ALL ON FUNCTION public.grindup_search(text), public.grindup_schema(uuid),public.grindup_close(uuid),public.grindup_issue_grant(uuid,integer,jsonb,boolean),public.grindup_submit(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grindup_search(text),public.grindup_schema(uuid),public.grindup_submit(text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grindup_close(uuid),public.grindup_issue_grant(uuid,integer,jsonb,boolean) TO authenticated;
