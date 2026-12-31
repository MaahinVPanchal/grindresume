SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
INSERT INTO public.grindup_roles(id,company,title,location,description) VALUES('20000000-0000-0000-0000-000000000001','TEST employer','TEST software intern','TEST location','Synthetic isolated PostgreSQL fixture');
RESET ROLE;
SET ROLE anon;
SELECT set_config('request.jwt.claim.sub','',false);
DO $$ BEGIN IF (public.grindup_search('software')->0->>'title') IS DISTINCT FROM 'TEST software intern' THEN RAISE EXCEPTION 'Search failed'; END IF; IF public.grindup_schema('20000000-0000-0000-0000-000000000001')->>'company' IS DISTINCT FROM 'TEST employer' THEN RAISE EXCEPTION 'Schema failed'; END IF; BEGIN PERFORM public.grindup_submit(repeat('0',64)); RAISE EXCEPTION 'Accepted invalid grant'; EXCEPTION WHEN OTHERS THEN IF SQLERRM='Accepted invalid grant' THEN RAISE; END IF; END; END $$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false);
DO $$ BEGIN IF (SELECT count(*) FROM public.grindup_roles)<>0 THEN RAISE EXCEPTION 'Role ownership isolation failed'; END IF;
 BEGIN PERFORM public.grindup_issue_grant('20000000-0000-0000-0000-000000000001',1,'{"name":"TEST Applicant","email":"test@example.invalid","availability":"February","statement":"Synthetic test only"}',false); RAISE EXCEPTION 'Consent bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM='Consent bypass' THEN RAISE; END IF; END;
 BEGIN PERFORM public.grindup_issue_grant('20000000-0000-0000-0000-000000000001',2,'{"name":"TEST Applicant","email":"test@example.invalid","availability":"February","statement":"Synthetic test only"}',true); RAISE EXCEPTION 'Version bypass'; EXCEPTION WHEN OTHERS THEN IF SQLERRM='Version bypass' THEN RAISE; END IF; END;
END $$;
-- The grant remains in a psql variable, never printed.
SELECT public.grindup_issue_grant('20000000-0000-0000-0000-000000000001',1,'{"name":"TEST Applicant","email":"test@example.invalid","availability":"February","statement":"Synthetic test only"}',true)->>'grant' AS grant \gset
RESET ROLE;
SET ROLE anon;
SELECT set_config('request.jwt.claim.sub','',false);
SELECT public.grindup_submit(:'grant')->>'receipt_id' AS receipt \gset
SELECT (public.grindup_submit(:'grant')->>'receipt_id'=:'receipt') AS same_receipt \gset
\if :same_receipt
\else
  \quit 1
\endif
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',false);
DO $$ BEGIN IF (SELECT count(*) FROM public.grindup_applications)<>0 THEN RAISE EXCEPTION 'Unrelated user can read applications'; END IF; END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
DO $$ BEGIN IF (SELECT count(*) FROM public.grindup_applications WHERE answers->>'statement'='Synthetic test only')<>1 THEN RAISE EXCEPTION 'Recipient did not receive exactly one application'; END IF; END $$;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false);
DO $$ BEGIN IF (SELECT count(*) FROM public.grindup_applications)<>1 THEN RAISE EXCEPTION 'Applicant receipt unavailable'; END IF; END $$;
RESET ROLE;
SELECT 'PASS: actual PostgreSQL persistence, applicant/employer RLS, public schema, explicit consent, stale version rejection, anonymous invalid grant rejection and same receipt on replay' AS test_result;
