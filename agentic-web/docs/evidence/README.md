# Interoperability test evidence — 31 December 2026

This is the actual hackathon branch, not the production site. The PNGs contain no keys, résumés or personal data. Screenshots are labeled by what was verified.

## Reproduce locally

From the isolated open-agentic-web worktree, run two terminals:

~~~powershell
node agentic-web/tools/serve_site.mjs agentic-web/career --port 8080 --open-as 127.0.0.1
node agentic-web/tools/serve_site.mjs agentic-web/cedar --port 8081 --open-as localhost
~~~

Open http://127.0.0.1:8080/ and http://localhost:8081/. Clone the official Cognizant agentic-web reference separately and check out commit 9211d76cf2d532b027127bc1aca3ef78b112964b. Substitute its folder in the commands below.

~~~powershell
node --test "agentic-web/tests/*.test.mjs"
node C:\path\to\agentic-web-reference\skills\agentify-website\scripts\build_network.mjs agentic-web/career/career_network.hocon --manifest agentic-web/career/agent-manifest.json --check
node C:\path\to\agentic-web-reference\skills\agentify-website\scripts\check_partner.mjs https://pay.tnjobs.site/tnjobs_pay --origin http://127.0.0.1:8080
pwsh -NoProfile -File agentic-web/tools/check_public_a2a.ps1
node agentic-web/tools/check_tnjobs_external.mjs C:\path\to\agentic-web-reference
~~~

Six local fixture tests, generated network validation and official partner check passed. The external diagnostics are bounded, read-only and use fixed public endpoints.

## 1. Real external A2A — directory and independent job agent

A2A is a message-exchange protocol, distinct from the linked network in a caller's browser. We fetched the publisher's Agent Card at https://a2acards.com/.well-known/agent-card.json and verified JSONRPC 1.0, the public discovery skill and no required authentication. We sent a genuine HTTPS POST to https://a2acards.com/a2a/v1 with Content-Type: application/json and A2A-Version: 1.0, without an Authorization header. The actual request used a generated UUID. Representative body:

~~~json
{"jsonrpc":"2.0","id":1,"method":"SendMessage","params":{"message":{"messageId":"<generated UUID>","role":"ROLE_USER","parts":[{"data":{"skill":"discover-agent-cards","query":"jobs","binding":"JSONRPC","v1Valid":true,"reachable":true,"limit":5},"mediaType":"application/json"}]}}}
~~~

**Actual result: HTTP 200, 55 matching cards.** First five: Aback Jobs, AITraining.jobs, CareJobs.Now, CDLJobs.Now, and Farro Jobs. Registry reachability reflects its last crawl; it is not an independent live verification of every agent.

Then we fetched Farro's own Agent Card at https://api.farro.im/.well-known/agent-card.json, verified JSONRPC 1.0, public search_jobs and no required security schemes, and sent a real read-only POST to https://api.farro.im/a2a with identical headers and no key. Actual request shape:

~~~json
{"jsonrpc":"2.0","id":4,"method":"SendMessage","params":{"message":{"messageId":"<generated UUID>","role":"ROLE_USER","parts":[{"data":{"skill":"search_jobs","arguments":{"q":"research intern","limit":3}},"mediaType":"application/json"}]}}}
~~~

**Actual result: HTTP 200, three Samsung Research America internship listings** in Mountain View.

| Title returned | Posted | Returned employer link |
|---|---|---|
| 2027 Summer Intern, Security Research Engineer (KNOX) | 23 Dec | [Greenhouse 8993554002](https://job-boards.greenhouse.io/samsungresearchamericainternship/jobs/8993554002?utm_source=farro-a2a) |
| 2027 Summer Intern, Agentic Browser Research Engineer | 23 Dec | [Greenhouse 8994178002](https://job-boards.greenhouse.io/samsungresearchamericainternship/jobs/8994178002?utm_source=farro-a2a) |
| 2027 Summer Intern, SoC Modeling | 22 Dec | [Greenhouse 8989888002](https://job-boards.greenhouse.io/samsungresearchamericainternship/jobs/8989888002?utm_source=farro-a2a) |

An earlier plain text part treated the literal JSON as a search term and returned zero. Correcting it to a structured data part solved this; another machine learning / remote search returned three senior roles. All are operator-reported results, not independent verification of current availability or applicant eligibility.

![Diagnostic screenshot of the actual A2A registry and Farro replies](GrinderResume_Real_A2A_Test.png)

*Browser-rendered diagnostic view of actual captured response excerpts, not the external websites' own UI.*

## 2. Genuine Cognizant external bridge, scripted model

The official check_partner script verified https://pay.tnjobs.site/tnjobs_pay from caller origin http://127.0.0.1:8080. Its public manifest, network JSON, link data, bridge HTML and action module returned HTTP 200. TNJobs advertises two read-only actions: salary_for_work and open_jobs. We added this exact peer origin, network URL and explicit public-data-only handoff instructions. Deadline Desk's discovery also passed but was not linked due to additional own-origin MCP calls.

The isolated Edge test used the official scripted model harness, never a real model provider:

1. The model script requested TNJobs Pay for three public Chennai data-entry jobs.
2. One actual consent card opened in the browser, which the harness answered Allow.
3. The browser loaded the genuine independent partner network and bridge.
4. The partner executed website_open_jobs with work=data_entry, place=Chennai, limit=3. Its own /data/jobs request returned HTTP 200.
5. The grounded tool result returned status succeeded. No fake key or Authorization header reached the remote origin.

Actual listing records: [Typist, Ultimate Construction Solutions](https://tnjobs.site/job/413505-typist-at-ultimate-construction-solutions-in-chennai), [Typist, K.K. Biotec Lab Service Llp](https://tnjobs.site/job/410177-typist-at-k-k-biotec-lab-service-llp-in-chennai), and [Computer Operator, Sri Vyshnavi Enterprises](https://tnjobs.site/job/410118-computer-operator-at-sri-vyshnavi-enterprises-in-chennai). These were generic scoped demonstration results, not recommended jobs for anyone.

![Actual live TNJobs bridge browser screenshot](GrinderResume_TNJobs_Browser.png)

*Actual isolated browser after the consented external exchange; model reply was scripted and summarized the real remote result. The remote data call is real; model reasoning is not.*

## 3. BYOK verification matrix

| Test | Verified status |
|---|---|
| Actual local Ollama Qwen3 4B model tool call | PASS, lookup_roles with region Boston |
| Actual local Otari to Ollama tool call | PASS, model alibaba/qwen3-4b returned exact tool and arguments |
| Windows local health and CORS | PASS while WSL was running, exact origin preflight 200 |
| Browser Stage 1 scripted checker | PASS including local shared shortlist, confirmation decline and peer consent decline |
| Genuine browser BYOK multi-hop | NOT PASS. Two real local model POSTs; upstream 90-second turn deadline expired before peer consent on CPU-only Qwen3 |
| TNJobs browser external bridge | PASS, scripted model with genuine remote public data |
| External A2A HTTP exchange | PASS independently of BYOK and browser bridge |

## 4. Exact WSL failure, cause and safe handoff

Ubuntu had previously been recovered by an elevated import-in-place of the old WSL disk. The distro was already registered and stopped, version 2. No disk was overwritten, formatted, copied, or unregistered. To resume BYOK, the exact first Linux launch attempt in the Windows diagnostic sequence was:

~~~powershell
wsl -d Ubuntu -- /snap/bin/ollama list
~~~

This would list the local models. WSL must attach the existing VHDX before Ollama can start. The approved host-scope command failed at that disk-mount step. The full error displayed (UTF-16 terminal null characters normalized):

~~~text
Failed to attach disk '\\?\D:\WSL\Ubuntu\ext4.vhdx' to WSL2: Access is denied.
Error code: Wsl/Service/CreateInstance/MountDisk/HCS/E_ACCESSDENIED
If this error was unexpected, please consider searching for existing or filing a new issue at https://github.com/microsoft/WSL/issues.
~~~

The cause Windows reported is permission denial attaching the recovered disk, not an Otari or model configuration failure. Earlier inspection showed the old VHDX owner SID differs from the current Windows account; this is consistent with a permissions issue, but does not establish the specific HCS/ACL root cause. A new import is not needed because Ubuntu is already registered. Never unregister it (that deletes distro data), format, overwrite or reset ownership. Do not change permissions broadly.

When the owner is ready, try these read-only diagnostics from the existing Administrator PowerShell. These were suggested for handoff, not executed in the latest test:

~~~powershell
wsl --list --verbose
wsl --status
wsl -d Ubuntu -- /snap/bin/ollama list
~~~

If Ubuntu boots, keep the terminal alive and start only the scoped Otari gateway according to [the project README](../../README.md). If the exact error remains, preserve the original disk and review its specific access permissions with the owner before any recovery. No ACL or ownership change was attempted in this test.

Only after the local gateway is healthy, run:
~~~powershell
node agentic-web/tools/check_peer_local_model.mjs C:\path\to\agentic-web-reference
~~~

The inference key is kept outside Git in the owner's root-only private WSL environment file. Do not print or paste it into chat or use the master key in the browser. No public deployment or paid inference was performed.


## 6. BYOK retest after Ubuntu recovery (31 December, evening)

Ubuntu boot succeeded again; Qwen3 4B was listed and Otari restarted. Windows
gateway health and both local manifests returned HTTP 200. The browser was
configured with the genuine local inference key and model alibaba/qwen3-4b.
The narrower query requested only website_get_career_state and the fictional
candidate degree, with /no_think. No external agent was requested.

~~~powershell
node agentic-web/tools/check_local_browser_read.mjs C:\path\to\agentic-web-reference
~~~

**Real browser result: timeout, not pass.** Trace recorded local model
alibaba/qwen3-4b, router 127.0.0.1:8000, two actual chat/completions HTTP 200
requests and no completed site tool result. The runtime gave its fixed
90-second deadline error. Ollama reported Qwen3 4B at 100% CPU, context 4096.
Even this narrowed test did not finish within the existing runtime limit.
No change was made to the official runtime deadline or system/GPU setup.
The earlier direct local model tool call and scripted external tests remain
valid separate results; the real model-driven browser action/peer remains pending.

![Actual real BYOK browser timeout receipt; local key hidden](GrinderResume_Real_BYOK_Browser.png)

*Actual browser screenshot, including the observed timeout. It is not a pass
or a failure of public A2A itself.*

## 7. Resource-bounded 0.6B local experiment (actual pass)

The owner approved one small-model experiment. We unloaded Qwen3 4B and pulled
official qwen3:0.6b (522 MB, same existing local Ollama). No external inference
provider or CUDA/driver changes. Both model files retained.

- Direct local Ollama API, thinking off, bounded prompt: tool call lookup_roles,
  region Boston, actual result 1.5 seconds / 20 generated tokens.
- Scoped local Otari configured zero pricing for ollama:qwen3:0.6b; after refreshing
  only the local Ollama hosted-provider roster, both alibaba/qwen3-0.6b and
  alibaba/qwen3-4b appeared in the model catalog. Direct real gateway tool call
  through alibaba/qwen3-0.6b returned the exact requested function in 1.74 seconds.
- First real 0.6B browser read chose the correct site action but passed unexpected
  description argument. Strict schema correctly rejected it. No fabricated answer.
- One bounded retry instructed exactly {} (no keys) for website_get_career_state.
  **PASS:** the real browser called local Otari, received HTTP 200, trace records
  website_get_career_state status ok and actual receipt succeeded. Final grounded
  reply: "The fictional candidate's degree is a Bachelor's." The two trace model
  calls were ~6.4 seconds apart. The unchanged runtime deadline was respected.
- The later real TNJobs peer test was aborted at the owner's request to stop laptop
  heat before completion. No completed receipt or real external model-driven peer
  success is claimed. Scripted model + genuine TNJobs bridge results remain distinct.
  Both loaded Ollama models were stopped; ollama ps empty and both weights retained.

![First 0.6B browser attempt: strict schema rejected an unexpected parameter](GrinderResume_Real_BYOK_06B.png)
![Actual successful local 0.6B BYOK browser grounded read](GrinderResume_Real_BYOK_06B_Retry.png)

Select alibaba/qwen3-0.6b in the local BYOK settings only when the user wants
to test. The bounded diagnostic can select that model with these arguments:
~~~powershell
node agentic-web/tools/check_local_browser_read.mjs C:\path\to\agentic-web-reference "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" C:\path\to\local-receipt.png alibaba/qwen3-0.6b
~~~
Do not run repeated or continuous inference when the laptop is hot. The owner's
device listed both models on disk and no loaded model after stopping them. The
real external diagnostic check_tnjobs_real_model.mjs is included for later, but
its attempt was stopped and is not a verified pass.

### Integrated live A2A read (31 Dec 2026)
The primary Agent Workspace now performs live public discovery at A2ACards, verifies a reviewed provider's actual card, then calls its A2A 1.0 JSON-RPC Search Jobs skill. No LLM key, applicant data or submission. A2ACards discovery returned 55 matches, 20 evaluated; only Farro's reviewed fixed HTTPS adapter is executable. The implementation refuses unrecognized cards, redirects, mismatched protocol/skill/auth, excessive response bodies and malformed responses; no URL from a peer is fetched by the server. The user explicitly consents to sharing job keywords, then sees actual HTTP status, latency and request/reply IDs. Five provider-reported listings returned in the real browser, including Samsung's Agentic Browser Research Engineer internship, Astera Research Intern and Motional ML Evaluation PhD internship. Employer link is not an application receipt, availability and eligibility are not independently verified. Save Role reuses the existing authenticated RLS workflow; the browser test verified the guest sign-in gate, no database write. The fictional CRUSE lab is collapsed by default.

Run the real app: npm run dev -- --host 127.0.0.1 --port 8082, then visit http://127.0.0.1:8082/agent-workspace.
Test: node agentic-web/tools/check_integrated_live_a2a.mjs C:\Users\HP\AppData\Local\Temp\agentic-web-reference

Evidence:
- [Actual registry and peer receipts](integrated-live-a2a-evidence.png).
- [Five returned employer listing cards](integrated-live-a2a-jobs.png).
- [Existing sign-in gate on Save Role](integrated-live-a2a-save-gate.png).

Worklittle's [public agent card](https://worklittle.com/.well-known/agent-card.json) explicitly describes A2A search and lists apply_for_job as **MCP/REST only**, signed-in applicant. Its [application API guide](https://docs.worklittle.com/jobs/api/apply-for-jobs) documents authenticated testing; that is not evidence of an A2A write capability. No account or application was created. A future employer-owned A2A write must publish an authenticated application schema and submit skill, explicit review, idempotency, and employer-issued receipt. Agent Customs' Cognizant engine guard is not automatic coverage for this independent A2A adapter.

### GrindUp first-party employer application path
A separate normal app route, /grindup, exposes real employer-published roles only, with no default synthetic data. Employers authenticate, publish their own role and required availability/statement fields, view their own incoming applications, or close their roles. Applicants search via A2A, request the published application schema, manually enter name/email and permitted optional fields, see an exact immutable review, and explicitly confirm. Supabase issues a five-minute single-role/version/payload bearer grant; the A2A submit endpoint accepts only that grant in the Authorization header, no session JWT or additional caller-supplied role/answers. The SQL transaction creates one application, returns its unique stored receipt, and idempotently returns that same receipt on replay within the grant's lifetime. Database RLS limits application reads to applicant and role owner. Employer identity is **self-identified**, not independently verified; no third-party ATS submission. Expired grants fail closed; issuance deletes expired grant records. Add scheduled expired-grant cleanup and verified employer onboarding before public release.

Discovery: http://127.0.0.1:8082/.well-known/agent-card.json. Agent endpoint: POST /api/grindup-a2a, A2A-Version: 1.0, JSON-RPC SendMessage. Published skills search_roles and get_application_schema (public), submit_application (single-use reviewed grant). Production HTTPS and registry publication remain future work. This is a narrowly scoped synchronous A2A implementation; full protocol certification is not claimed. The Cognizant browser lab and external Farro/TNJobs reads remain separate from GrindUp's own employer application channel.

Actual tests:
- Existing ephemeral Docker image public.ecr.aws/supabase/postgres:17.6.1.064, no network, no port, temporary in-memory data. Run SQL bootstrap, migration 0012, then synthetic test SQL using psql -v ON_ERROR_STOP=1. Actual PostgreSQL verified persistent application, explicit consent, stale version denial, invalid grant rejection, applicant/employer-only RLS and same receipt on replay. Container exited and was removed automatically. No real applicant, actual role, or production database access.
- node agentic-web/tools/check_grindup_guest.mjs C:\Users\HP\AppData\Local\Temp\agentic-web-reference validates live local app page and discoverable card (HTTP 200), rejects grantless submit (HTTP 401) and observes browser guest employer sign-in gate. No real role created, no application sent.
- [Actual GrindUp guest search UI](grindup-guest-workspace.png) and [authenticated employer action gate](grindup-guest-employer-gate.png). They show actual product UI, not simulated applications.
- TypeScript compilation passes. Migration 0012 is committed but **not applied to production**. Full authenticated browser-to-A2A-to-database round trip still needs a separately configured local Supabase auth/PostgREST test environment; no claim of production application operation. To make available to users, apply reviewed migration to a staging instance first and validate account authorization, public registration, grant expiry/replay and role closure. Then explicitly onboard legitimate employers and publish the reviewed HTTPS Agent Card.

### Authenticated browser-to-A2A receipt, real local Supabase stack (31 Dec 2026)
GrindUp's application flow is now included in Agent Workspace: native site action search_grindup_roles calls the actual A2A search_roles endpoint; open_grindup_application validates an exact role returned by that search, fetches its actual application schema, and opens the same private site-owned form used by /grindup beside the native assistant. It opens UI only. Applicant values, account token, grant and receipt never enter the model conversation or trace. The actual signed-in visitor reviews the exact fields and confirms manually; the scoped grant authorizes just that immutable application. No session JWT is offered to the model. Guest form requires sign-in. Real role queries never use fictional fixtures as fallback; optional fictional laboratory remains separate.

Full automated browser test PASSED, using installed images PostgreSQL 17.6.1.064, GoTrue 2.184.1, PostgREST 14.1, disposable internal Docker network and tmpfs database. GoTrue actually created three synthetic local-only accounts; employer actually published the TEST role via authenticated PostgREST. A dedicated loopback gateway exposed only the local Auth and REST paths. Test app on 8083 was launched with its own cache (GRINDUP_LOCAL_TEST=1) and both VITE_SUPABASE_URL/SUPABASE_URL set to the local gateway, with a disposable anon JWT and no production credentials. Verified the browser client URL before running. The model was scripted; native tool selection made genuine A2A calls and retrieved the actual fixture. The real GoTrue applicant browser session signed in, the site-owned private form rendered, exact review showed TEST applicant answers, employer inbox was empty before confirmation, actual A2A submit returned database receipt 48d7a7f2-b5a9-477f-a3b9-8f1e3bd7fdbc. After confirmation the employer saw exactly one stored application, the applicant saw the same receipt, and a third account saw zero applications. Private answers were absent from recorded model requests.

- [Actual authenticated private form](grindup-auth-form-local-test.png)
- [Exact confirmation screen](grindup-auth-reviewed-local-test.png)
- [Persisted local receipt and native tool evidence](grindup-auth-receipt-local-test.png)

Test command: node agentic-web/tools/check_grindup_authenticated_browser.mjs C:\Users\HP\AppData\Local\Temp\agentic-web-reference. Requires an independently configured disposable local Auth/PostgREST instance at 127.0.0.1:55555, the app running on 8083 pointed at that exact instance, migration 0012 applied only there and no real API keys. The test refuses a browser client not containing this local gateway URL. It creates local TEST accounts/roles only. All temporary containers, network, gateway, second app and fixture data were removed afterward; existing Redis and Otari left intact. Earlier note that full authenticated browser round trip was pending is superseded by this verified test. Production and partner adoption remain pending; no actual human employer or applicant contacted, no deployment and no external model inference.

Setup notes for a fresh disposable test stack: use private internal Docker networking, a temporary PostgreSQL cluster with no exposed DB port, separate auth schema and postgres search_path=auth,public before GoTrue migration; create anon/authenticated/service_role database roles and auth.uid JWT-claims function, apply migration 0012, configure GoTrue with local mail autoconfirm and a synthetic disposable signing secret, configure PostgREST same signing secret and anon role. A loopback-only gateway mapping /auth/v1 to GoTrue and /rest/v1 to PostgREST supports the Supabase browser/API clients. Never use a real JWT or production endpoint. Existing tested image versions above; no new downloads or system changes.

Final post-bridge regression evidence: the existing integrated app browser harness passed with 9 scripted model requests and 6 grounded website actions (normal company directory, separate native CRUSE and shared local receipt). Official Stage 1 checker PASS using the explicit Edge executable:
node C:\Users\HP\AppData\Local\Temp\agentic-web-reference\conformance\check_site.mjs http://127.0.0.1:8082/agent-workspace/ --local-site --scripted-only --chrome "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

The checker observed 12 scripted model requests, all published JSON/reference/CORS/secret checks passed, grounded action passed, irreversible review declined, external TNJobs consent declined, visitor key only sent to model router. P4 warning: it conservatively stopped the public GrindUp JSON-RPC Search Roles POST because it treats POST as potentially irreversible; this is a read-only protocol request, and the actual submit skill remains separate and consent-scoped. Default Chrome initially timed out with no model request; Edge passed. Local HTTP allowed for testing, production HTTPS and real model check remain outstanding.

### Genuine autonomous BYOK public job search (31 Dec 2026)
Native assistant now calls the actual public A2ACards→Farro search via site action website_search_public_job_agents, explicitly asks permission for the exact short public keywords, and returns only provider records/receipts. It does not expose private data or submit. A real natural prompt resulted in genuine autonomous selection of this site action, public search HTTP 200, and two real Qwen Nebius inference responses through local Otari. See [recorded actual result and settled cost](grindup-nebius-live-jobs-result.md). Paid cost $0.000856, 7,826 total tokens, temporary scoped paid key/provider disabled. This was not model-scripted. The final harness privacy assertion initially failed on its disposable synthetic browser key indicator; hardened credentials/referrer handling afterward and repeated a free scripted native browser real A2A read. It received four actual upstream HTTP 200 receipts; local req authorization false, no key flags/cookies, exact public consent, five actual roles. See [scripted diagnostic chat screenshot](grindup-live-public-jobs-scripted-privacy.png), not the paid output. Actual protected Nebius key never entered browser. No additional paid calls. No real job application, no production deployment.

Post-live-search official Stage 1 check PASS using explicit Edge and --local-site --scripted-only: 13 scripted model requests, 11 website actions, all published files/references/CORS/secret checks passed. The new public read-only A2A consent dialog showed the exact "Stage 1 check" query; checker declined and no lookup was sent. Native irreversible fictional review and external TNJobs partner consent were also declined, and the checker confirmed visitor key only reached its model router. P4 retains the earlier conservative warning for first-party GrindUp public A2A JSON-RPC read POST; production HTTPS/actual hosted model check still pending.
