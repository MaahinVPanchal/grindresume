-- Synthetic accounts only in isolated disposable DB. Before application flow.
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
DO $$ BEGIN
 BEGIN
 INSERT INTO public.grindup_roles(company,title,location,description) VALUES('TEST employer','TEST role','TEST location','TEST description');
 RAISE EXCEPTION 'Unapproved publish succeeded'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 INSERT INTO public.grindup_employer_requests(company,website_url,authority_attested,status,reviewed_at) VALUES('TEST employer','https://example.invalid',true,'approved',now());
 RAISE EXCEPTION 'Self-approval succeeded'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
INSERT INTO public.grindup_employer_requests(company,website_url,authority_attested) VALUES('TEST employer','https://example.invalid',true);
DO $$ BEGIN
 BEGIN UPDATE public.grindup_employer_requests SET status='approved',reviewed_at=now(); RAISE EXCEPTION 'Self-update succeeded'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
-- Manual synthetic operator approval, never a public self-service action.
UPDATE public.grindup_employer_requests SET status='approved',reviewed_at=now() WHERE owner_id='10000000-0000-0000-0000-000000000001';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
DO $$ BEGIN
 BEGIN INSERT INTO public.grindup_roles(company,title,location,description) VALUES('Different company','TEST role','TEST location','TEST description');
 RAISE EXCEPTION 'Company impersonation succeeded'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT 'PASS: pending employer cannot publish, self-approve, self-update or spoof another company' AS test_result;
