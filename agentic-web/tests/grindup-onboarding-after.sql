-- A reviewed employer subsequently has access revoked; a prepared grant
-- must not permit a new submission and public search/schema hide the role.
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',false);
SELECT public.grindup_issue_grant('20000000-0000-0000-0000-000000000001',1,'{"name":"TEST second applicant","email":"second@example.invalid","availability":"TEST","statement":"TEST only"}',true)->>'grant' AS revoked_grant \gset
RESET ROLE;
UPDATE public.grindup_employer_requests SET status='revoked',reviewed_at=now() WHERE owner_id='10000000-0000-0000-0000-000000000001';
SET ROLE anon;
DO $$ BEGIN
 IF public.grindup_search('software') IS DISTINCT FROM '[]'::jsonb OR public.grindup_schema('20000000-0000-0000-0000-000000000001') IS NOT NULL THEN RAISE EXCEPTION 'Revoked role visible'; END IF;
END $$;
-- Call in helper function, passed token via psql variable without logging.
RESET ROLE;
CREATE FUNCTION public.test_revoked_grant(token text) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN
 PERFORM public.grindup_submit(token); RETURN false;
 EXCEPTION WHEN OTHERS THEN RETURN SQLERRM='Employer unavailable or not approved'; END $$;
SET ROLE anon;
SELECT public.test_revoked_grant(:'revoked_grant') AS denied \gset
\if :denied
\else
\quit 1
\endif
RESET ROLE;
SELECT 'PASS: revoked employer hidden from search/schema, previously issued grant cannot create application' AS test_result;
