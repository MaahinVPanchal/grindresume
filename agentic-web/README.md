# GrinderResume – Open Agentic Web prototype

This standalone, fictional browser research prototype is intentionally isolated from the real TanStack/Supabase application. It uses public synthetic records, the existing cream/peach/sage theme, and the upstream patched nsdeploy runtime from Cognizant agentic-web commit 9211d76cf2d532b027127bc1aca3ef78b112964b (Apache 2.0, runtime license included). No private applicant files, environment secrets or real Gmail access are used.

## Run locally (Node 22+)
Launch the vendored, unchanged upstream local server from this worktree (two terminals):
~~~powershell
node agentic-web/tools/serve_site.mjs agentic-web/career --port 8080 --open-as 127.0.0.1
# Second terminal:
node agentic-web/tools/serve_site.mjs agentic-web/cedar --port 8081 --open-as localhost
~~~
For rebuilding and official checks, obtain the upstream reference at the pinned commit:
```powershell
git clone https://github.com/cognizant-ai-labs/agentic-web.git agentic-web-reference
git -C agentic-web-reference checkout 9211d76cf2d532b027127bc1aca3ef78b112964b
node agentic-web-reference/skills/agentify-website/scripts/serve_site.mjs agentic-web/career --port 8080 --open-as 127.0.0.1
# Second terminal:
node agentic-web-reference/skills/agentify-website/scripts/serve_site.mjs agentic-web/cedar --port 8081 --open-as localhost
```
Open http://127.0.0.1:8080 and http://localhost:8081. Use AI model settings (BYOK) to connect a CORS-compatible model provider; no model calls are made without configuration. Never enter private data in the chat. Loopback runtime configurations may persist keys in a local cookie. Do not share keys with the developer or use broad/unlimited keys; clear the setup and close the tab after testing.

Sample: "Which fictional Boston roles match the sample candidate?" Then "Ask Cedar Employer Board for Boston roles, and check the sample inbox." Only the latter tool can contact the partner, after the runtime's consent dialog. The peer runs its own network in the caller's browser and uses a public read bridge on its own origin. Only allow listed origins. Denial or outage should be reported as incomplete, never fabricate results. This is bounded, vetted peer selection, not a general NANDA Index discovery integration.

## Tests
```powershell
node --test "agentic-web/tests/*.test.mjs"
node agentic-web-reference/skills/agentify-website/scripts/build_network.mjs agentic-web/career/career_network.hocon --manifest agentic-web/career/agent-manifest.json --check
node agentic-web-reference/skills/agentify-website/scripts/build_network.mjs agentic-web/cedar/cedar_board.hocon --manifest agentic-web/cedar/agent-manifest.json --check
node agentic-web-reference/conformance/check_site.mjs http://127.0.0.1:8080/ --local-site --scripted-only
```

## Hosting readiness (not deployed)
Publish career and cedar directories independently on HTTPS with CORS for public manifest, resolved JSON, discovery, runtime and bridge resources (serve dotfiles). Do not host private assets; all files here are public synthetic data. Replace local partner URL in career HOCON tool, link_labels and instructions, data.js peer and index link; replace allowed_peers origin in career manifest, and callerOrigins in cedar bridge. Rebuild with upstream build_network.mjs (omit --check to regenerate) and rerun conformance at deployed URLs. The runtime's browser model exchange needs a compatible CORS-enabled provider; provision a capped mechanism for judges before public submission. No paid keys are supplied.

## Limits
No real job discovery, Gmail, background schedule, autonomous application or email, NANDA Index registration, full internet search or production use. Browser agents coordinate per request; durable independent workers and real mail consent are future scope. Fictional site data is not a claim of real hiring. Runtime is unchanged upstream; consent cards show short request previews, so instructions restrict requests to geographic/role categories; no personal data is accepted by the peer's bridge. The runtime's same-page prompts are not a hard guarantee against model prompt injection, so all operations affect only synthetic tab-local state; peer reads remain public and read-only. The separate inbox fixture is a read-only independent tool, not a hosted background agent.



## Optional positive-consent browser integration test
With both local servers already running, pass the pinned upstream reference checkout to this helper:

~~~powershell
node agentic-web/tools/check_peer_browser.mjs C:\path\to\agentic-web-reference
~~~

An optional third command argument is the Chromium/Edge executable path (defaults to the typical Windows Edge location). The test requires ports 8791 and 9228 for a loopback-only fake router and isolated headless browser. It chooses a model ID offered by that fake router, not a real provider. The upstream browser harness blocks non-loopback traffic. Verified: one consent card, successful peer read via bridge, both synthetic Cedar role IDs reached the scripted model, no client key reached the peer. This is not proof of real LLM reasoning. Use the conformance checker above for the separately verified decline path.

## Verified local results
- Both network builds and generated-file checks passed.
- Four fixture/action unit tests passed.
- Official Stage 1 scripted-only browser conformance passed (HTTP is local-only; live model check skipped).
- Official check_partner passed for Cedar from the career origin.
- Positive consent browser test passed, including grounded fixture evidence and no key leak.
- Real provider inference, public HTTPS hosting, live mail/jobs, and ongoing scheduler are not implemented/verified.
## Shared human/agent workspace
The human catalog buttons and agent tools import the same career/workspace.js module.
save_demo_role and remove_demo_role update the visible shortlist and are reversible.
record_demo_intent records a fictional availability and role only after a runtime
confirmation card (manual form uses a browser confirmation). No real application,
email or personal data is sent. The local state is reset with the tab; no database.
The peer cannot access or modify the workspace; its bridge only shares public role data.
CRUSE is available for a generated review/form, not a substitute for action confirmation.
The tests verify shared state, validation, and scoped peer isolation.

## Local Otari provider in WSL (zero hosted spend)
The restored Ubuntu's existing Docker + Snap Ollama are reused. Ollama listens on
WSL loopback 127.0.0.1:11434. The pinned image and configuration are in local-otari/.
Otari uses host networking solely to reach that loopback endpoint and binds 127.0.0.1:8000;
no published ports, only exact local CORS origins, model inference only, hosted providers
and fallback are not configured. The browser can select the local model
alibaba/qwen3-4b and local Provider URL http://127.0.0.1:8000/api/v1 in Advanced AI settings.
Do not connect a hosted provider or enter personal data. Keep the existing private key
outside source control; only the inference key may be used in the browser.

In the restored Ubuntu shell, start/inspect:
~~~bash
cd /mnt/d/octCoding/grindresume-agentic-web/agentic-web/local-otari
export OTARI_PRIVATE_ENV=/root/.local/share/grindresume-otari/local.env
docker compose config --quiet
docker compose up -d --pull never otari
docker compose ps
curl -fsS http://127.0.0.1:8000/api/v1/health
/snap/bin/ollama list
~~~
The scoped key is CAREER_LOCAL_API_KEY in the root-only private environment file.
Do not print that file, share the key, or paste it into chat. Do not use the master key
in the browser. Run docker compose stop otari to stop only this gateway. WSL may
shut itself down when idle; restart the scoped service when needed.
The local gateway, Qwen3 and exact tool call were tested successfully, Windows health and
CORS verified. Local model weights and Docker images are on the restored WSL disk,
not part of Git. All original application source/main untouched.

## Actual local model browser diagnostic (bounded)
With the two demo servers running, WSL alive, and Otari healthy, run this diagnostic:
~~~powershell
node agentic-web/tools/check_peer_local_model.mjs C:\path\to\agentic-web-reference
~~~
It reads the inference key only into isolated browser memory from the owner-specific
WSL environment file and blocks external browser traffic. Do not expect a pass until
the local model is fast enough for the fixed upstream 90-second turn deadline.
On the recovered laptop Qwen3 4B ran CPU-only: 2 actual browser gateway requests,
then timeout before peer consent. Actual direct Otari-to-Ollama function calling,
scripted browser cross-site allowance/denial, and Stage 1 scripted shared-state
confirmation all passed separately. Live multi-hop browser reasoning remains unverified.
No public deployment or paid provider calls performed.
## Public website network and A2A interoperability
Two distinct protocols are tested here:
- Agentic-web linked network: TNJobs Pay is now a vetted external read-only peer,
  in the manifest's exact allowed origins and network tool URL. Explicit visitor
  consent is required before contact. The partner's open_jobs and salary_for_work
  share public facts only. No profile/resume, credentials or application is sent.
- A2A JSONRPC v1.0: the PowerShell diagnostic check_public_a2a.ps1 validates
  public discovery cards and sends fixed structured requests to the registry
  and Farro Jobs. This is independent from the browser linked-network runtime;
  it is not an automatic full A2A browser adapter or general agent directory crawl.

~~~powershell
# From isolated worktree:
pwsh -NoProfile -File agentic-web/tools/check_public_a2a.ps1
node agentic-web/tools/check_tnjobs_external.mjs C:\path\to\agentic-web-reference
~~~

Observed 31 Dec 2026: registry endpoint POST https://a2acards.com/a2a/v1 HTTP 200,
55 jobs-related JSONRPC v1-valid reachable-at-last-crawl cards returned.
Independent Farro endpoint POST https://api.farro.im/a2a HTTP 200, search_jobs
research intern, limit 3, returned Samsung Research America internship records incl.
Agentic Browser Research Engineer (Greenhouse 8994178002). These are agent-reported
results, not employer-verified current openings or eligibility. No credentials sent.
Actual scripted-model browser TNJobs read PASS: one consent card accepted,
public HTTPS manifest/network/bridge fetched; data/jobs HTTP 200 through remote
website_open_jobs for data_entry/Chennai/limit 3. Actual data returned:
Ultimate Construction Solutions Typist, K.K. Biotec Lab Service Llp Typist,
Sri Vyshnavi Enterprises Computer Operator. No key reached external origin.
Official check_partner also passed Deadline Desk discovery; not linked because it
advertises additional own-origin MCP calls. The test uses a local fake model and
fake key; external bridge and public data are genuine. Local real BYOK browser
model remains unverified end-to-end: WSL failed to restart with E_ACCESSDENIED
on old disk after idle. Do not unregister, format, or change ownership without
explicit permission. No external paid inference, real application, or public deploy.

## Captured test evidence

See [Interoperability evidence and WSL handoff](docs/evidence/README.md) for precise request envelopes, real HTTP responses, verification status, reproducible commands and the exact WSL disk-attachment error. Screenshots:

- [Actual A2A registry and Farro diagnostic screenshot](docs/evidence/GrinderResume_Real_A2A_Test.png)
- [Actual browser TNJobs consent and remote read screenshot (scripted model)](docs/evidence/GrinderResume_TNJobs_Browser.png)
- [Actual real BYOK browser retest timeout screenshot (gateway connected, no completed tool)](docs/evidence/GrinderResume_Real_BYOK_Browser.png)
- [Actual successful Qwen3 0.6B real BYOK browser grounded read](docs/evidence/GrinderResume_Real_BYOK_06B_Retry.png) (one bounded exact-schema retry; external real-model peer attempt stopped)

## Optional Nebius cloud test (credential handoff only)
See [private Nebius handoff](local-otari/NEBIUS_HANDOFF.md). Existing local Otari/Ollama remains unchanged; no cloud key or paid requests in the repository.


## Verified cloud BYOK via self-hosted Otari (Dec 31, 2026)

The Nebius Token Factory key was stored in a root-only WSL file (mode 0600). A nonbilling
GET to the official https://api.tokenfactory.nebius.com/v1/models returned 19
models. Web pricing was checked against the provider's public model catalog:
https://tokenfactory.nebius.com/api/public/models_info. No credits were topped up.

All three browser trials used the same unmodified visitor prompt:
"Find three current data-entry job openings in Chennai and show me their original links."
The assistant model had the real TNJobs peer available as a callable tool, not a
hardcoded HTTP job-search function. No visitor prompt contained a tool name, code,
or schema. The unmodified upstream runtime generated the model tool schema and
would defer peer contact until a consent card is accepted.

| Attempt | Actual provider model | Result | Settled cost per Otari |
| --- | --- | --- | ---: |
| 1 | Qwen/Qwen3-30B-A3B-Instruct-2507 | 3 real HTTP200 calls; selected internal opportunity specialist and grounded local fictional search, then fourth request denied by cap. No peer consent/read. | $0.000502 |
| 2 | Qwen/Qwen3-30B-A3B-Instruct-2507 | 1 real HTTP200 call; named TNJobs but generated a link rather than calling its tool. No consent/read. | $0.000223 |
| 3 | openai/gpt-oss-120b | 1 real HTTP200 call; correctly identified TNJobs and requested permission in ordinary text rather than creating runtime consent card. Session closed, so no further turn or external read. | $0.000310 |

Total: **5 real calls, 7,324 input and 620 output tokens, USD $0.001035**.
Gateway average per attempt was 1088, 1416 and 1201 ms respectively. No unpriced
requests, no key leaked to partner, and no personal data was sent.
The third screenshot's green real-LLM badge confirms actual cloud inference,
not a completed external partner lookup.

Actual captures (not mockups):
- [Attempt 1: capped after local delegation](docs/evidence/nebius-natural-peer.png)
- [Attempt 2: real Qwen, no peer tool invocation](docs/evidence/nebius-natural-peer-second.png)
- [Attempt 3: GPT-OSS text consent request](docs/evidence/nebius-gptoss-natural-peer.png)

Separate prior scripted positive-consent TNJobs test demonstrably fetched actual
public job records across independent origins; it is not proof that a real model
chose this peer. Separately, genuine external A2A directory and Farro requests
passed, but they were direct protocol probes, not these browser model turns.
The fully autonomous live BYOK external peer path is therefore **not verified**.
The next engineering step is to let a legitimate plain-language approval turn
continue in the same browser session and test actual emitted tool call, consent,
read receipt, and original source links; do not count prose consent as a receipt.

The exact source model tool schema in upstream runner.js is created from the
published link label: "Hand off to the [label] network. Provide a natural-language
request." The tool name is tnjobs_pay. The final HOCON now distinguishes live
Tamil Nadu vacancies from demo Boston/Bay Area fixtures, offers a clearer peer
capability description and tells agents to invoke matching tools instead of guessing.
Official build/check produced no warnings, all 6 local tests passed, and Stage 1
scripted conformance PASS after revisions. Existing HTTPS local warning and
reversible removal warning are expected. Real public HTTPS hosting remains pending.

### Cost and scope guard

The local Otari service retains both Ollama models and the same local inference
credential, now explicitly restricted to them. During this temporary test only,
an OpenAI-compatible SDK instance used the official Nebius base URL, not OpenAI's
billing endpoint. Each model got its own inference-only short-lived key, exact
provider rates, lifetime request count and no search/code tools, no fallback,
zero SDK retries. Paid models were not exposed to the original local key.
The tests were additionally guarded at a loopback proxy. In the final run the
maximum was 4 requests, each with n=1 and max_tokens=1024; with a max context
of 131072 and prices $0.15/$0.60 per million, the conservative maximum for
all four was $0.0811008, plus $0.000725 settled cost of prior tests (<$0.10).
The browser saw only a temporary random local proxy key; the gateway inference key
and provider credential stayed outside the browser. The proxy accepted text-only
chat completions and function tools, one exact model and exact loopback origins.
The test harness source is [tools/check_tnjobs_nebius.mjs](tools/check_tnjobs_nebius.mjs).
It cannot run again using the disabled private key; it is retained as an exact
record of the final test, not an invitation to spend. No model weights downloaded
and no Ollama inference ran during the cloud tests.

After testing, all three temporary inference keys and both temporary Nebius
hosted provider entries were disabled (not deleted); both Ollama models,
original inference key, same pinned Otari image and gateway database are intact.
Otari was healthy, and /snap/bin/ollama ps showed no loaded model. Do not reactivate
a test key or paid provider without renewed approval and a fresh explicit budget.
The owner should rotate the Nebius credential that was mistakenly shared in chat.
No key contents, private configuration file, or secret are included in Git.

## Visitor-visible Agent Activity / BYOK status

Open the assistant section at http://127.0.0.1:8080/#assistant. The new
dashboard uses the upstream public TraceBus event subscription and wraps the
existing consent UI callback; the upstream engine/runner is unchanged. A
model configuration does not claim that inference succeeded: the card shows
router origin, selected/returned model, last observed response duration and
whether the provider actually replied. The button opens the existing secure
AI model settings; the panel never reads or copies key contents into the DOM.

The per-turn counters and timeline distinguish:
- Model requests/responses versus actual local or external agent execution.
- Real consent UI invoked, allowed or declined; peer manifest load and dispatch.
- Returned peer output versus a successful grounded website tool receipt.
- Failures, skips, and a peer that never actually dispatched.

The panel only renders allowlisted metadata (agent/model/tool names, host,
status and timing), never prompt/argument/response bodies, headers, credentials
or full router URLs. The diagnostic runner explicitly marks test mode to avoid
mislabeling scripted model replies as genuine inference. This is separate from
the direct A2A protocol probes, not an A2A browser integration.

[Actual visitor-visible UI evidence](docs/evidence/activity-panel-tnjobs-scripted.png)
captured during an independently hosted TNJobs peer test using a **scripted**
model router and fake local key. Observed: four scripted model replies, one
consent approved, one external dispatch, one peer reply, one grounded
website receipt, `pay.tnjobs.site/data/jobs` HTTP 200, three public job records
reached the model, zero external key leakage. NO real inference occurred.
The UI counts and consent/receipt statuses were also asserted in the test:

~~~powershell
node agentic-web/tools/check_tnjobs_external.mjs C:\path\to\agentic-web-reference
node --test "agentic-web/tests/*.test.mjs"
~~~

The successful scripted bridge is independent evidence from the incomplete
natural Nebius tests. The panel does not manufacture successes.

## Native in-chat CRUSE intent form (local fictional demo)

This implements the same **interaction pattern** as the reference pizza demo,
without modifying the upstream runtime: ordinary website controls remain usable;
the assistant uses the same existing shortlist action and shared workspace;
the actual model-call surface exposes `render_cruse`. It generates an ordinary
version-1 form with two required fields based on returned state: exact IDs/titles
of currently shortlisted fictional roles, and the action's validated availability
enum. No `submit.actions` in the form; the official renderer returns selected
values as a CRUSE interaction on the next model turn. Each form ID includes the
observed workspace version (for example, `demo-intent-form-v2`). The assistant
rereads current workspace state and checks that the selected role and original
draft version still match. A changed shortlist requires a fresh review.

The official runtime's immutable Review actions dialog displays the exact
registered `record_demo_intent` action, local origin, irreversible marker, role
ID, chosen availability, and `expectedWorkspaceVersion`. The shared action
revalidates the version **after** confirmation, refuses stale or duplicate
payloads, and creates a unique local demo receipt only after actual success.
The same ordinary human UI invokes the same versioned state function. This is
tab-local simulated state, not an application database or an employer receipt.

Actual browser evidence from the upgraded isolated scripted model test:

1. [Native chat intake at workspace v1, visitor chose March](docs/evidence/cruse-generated-intake.png).
2. Native review showed the exact role, March and expected version; Cancel
   returned a cancelled receipt, left the intent empty and preserved the shortlist.
3. A human used the ordinary catalog button to shortlist another role after
   a draft had been generated. [Old form rejected stale; nothing sent](docs/evidence/cruse-stale-draft.png).
4. Reopened the form at v2 and selected February.
   [Native immutable review: registered action, origin, exact version](docs/evidence/cruse-native-review.png).
5. Clicked Confirm actions. [Chat shows actual returned unique demo receipt](docs/evidence/cruse-confirmed-chat.png).
   [Ordinary workspace shows the same receipt and source, from reviewed v2 to saved v3](docs/evidence/cruse-shared-workspace.png).
6. Repeated the same role and date with the refreshed version and confirmed.
   [Action refused duplicate and showed the original receipt ID](docs/evidence/cruse-repeat-rejected.png);
   original workspace state and receipt were unchanged.

24 scripted model HTTP requests and 16 actual tool calls during the test. Trace
review decisions: shown, decline, shown, allow, shown, allow. Exact saved role:
GR-101 | Retrieval research intern | February 2027 | Fictional review saved locally.
One unique DEMO UUID was generated by the shared action, not by the scripted
model. Unit tests separately prove a changed revision rejects the stale action
even if it reaches execution, and replaying the earlier reviewed payload can't
change the existing receipt. Native confirmation was clicked, never bypassed.
No personal data, no real application, no employer-side write and no real inference
took place. The panel observes native review decisions and distinguishes cancelled,
refused, unknown and succeeded receipts.

Replay the complete diagnostic (no paid calls):

~~~powershell
node agentic-web/tools/check_cruse_intent_browser.mjs C:\path\to\agentic-web-reference
~~~

An optional fourth CLI argument is an existing evidence output directory after
the explicit Edge executable path. Six captures above are actual browser
screenshots from a passing test, not reference screenshots or mockups. The
scripted router's model name does not mean a real GPT model was invoked.


### External employer workflow: planned, not implemented

The TNJobs peer exposes public read-only job and salary search. When the user
asks what jobs match a resume, a future workflow must separate local profile
analysis from external query: extract and approve a minimal nonsensitive skill,
location and role query; do not send a resume to a generic search peer. Show only
returned title, employer, original posting link and source status. The user can
open an original listing. A posting link is **not** an application receipt, and
external listings must not be put in the local GR-ID fictional intent workspace.

Only if a separate, legitimate employer publishes authorized application actions
could the site implement the next steps:

- Discover a compatible employer's own network/capability and verify its origin,
  authentication and permitted actions. Ask for explicit consent before contact.
- Invoke a permitted read-only `get_application_schema` action for the chosen
  exact role ID. Render required fields dynamically from that actual schema;
  no guessing, scraping or unauthorized form filling. Show exactly what data
  would go to which employer, minimize data, validate required fields, and don't
  request or share credentials in chat.
- Preview a complete, immutable payload; the user must explicitly approve any
  actual application submission to that employer. Only then call a published,
  authorized `submit_application` action on the correctly authenticated
  employer origin, using an idempotency key and exact role/schema revision.
- Show a verified returned receipt with the employer's request/application ID,
  source and status. If the result is declined, failed, unknown or absent, say
  so; never claim submission from generated text, a clicked link, or a timeout.
  Recheck the existing receipt before retrying any unknown outcome to prevent
  duplicate applications.

No external employer application actions were discovered or invoked here. The
verified local CRUSE demo illustrates only the interaction and confirmation
contract; genuine autonomous external BYOK read remains unverified as recorded
above. Existing direct A2A probes and live scripted TNJobs public read are
separate capabilities. This is not production recruiting or resume submission.

## GrinderResume application integration (Agent Workspace route)

This is a **real TanStack Start / React route**, not a second static app or
iframe: [Agent Workspace](http://127.0.0.1:8082/agent-workspace) is linked from
the existing GrinderResume Shell, reuses its navigation, background, typography,
glass components, buttons and real company routing. The ordinary app remains
the source of truth. The separate portable two-site lab in this folder remains
available for reproducing previous evidence.

Start from the application worktree root with installed dependencies:

~~~powershell
npm run dev -- --host 127.0.0.1 --port 8082
~~~

Vite startup runs `scripts/sync-agentic-runtime.mjs`, copying only the canonical
runtime/network assets into ignored `public/agent-workspace/` for the actual
React route to mount. No static duplicate `index.html`, no private app data, no
.env files, credentials or résumé storage copied. The integrated generated
manifest has eight local website capabilities and one consented vetted public
peer (TNJobs). The portable localhost Cedar lab is explicitly excluded from
this integrated manifest and fixture-state read. Scoped CORS serves only the
public discovery JSON; the private application route and services do not receive
wildcard headers. The exact public hosting rules are in public/_headers; verify
the actual deployed origin's response headers before submission.

The **real first-party capability** `website_search_company_directory` is a
bounded read-only adapter over the existing FEATURED catalog, the exact same
120 companies rendered on Discover. The actual app search UI calls the same
function. Returns exact public company name, domain and canonical company
route, not unverifiable live role counts or current job listings. The normal
company route is the appropriate next step; a visitor can choose an actual
job there and use the existing explicit Save role button. That owner-scoped
Saved UI and résumé workspace are available from normal navigation but are
not read, mutated or passed to this agent. No authenticated session or app
API key is supplied to the runtime by this integration; the visitor configures
the agent model separately through its native BYOK UI.

The **fictional** React demo panel uses the same canonical tab-only workspace
module as the native browser agent. Its normal human shortlist buttons and
generated CRUSE intake/review action update that state; receipt is visible on
the React route. It is not an authenticated Saved role and never submits a real
application. User must not give résumé/email or personal data to the agent.
TNJobs remains a publicly readable, consent-required, read-only peer. Its actual
bridge test is documented separately; no new paid or external call was needed
to prove this first-party app integration.

### Actual integrated browser evidence

The isolated browser diagnostic opened the actual app, found the new normal
navigation link and privacy boundary, searched the human directory for OpenAI
and verified the normal link `/company/openai`. Then the real site-owned
directory tool returned OpenAI and the same exact link; the activity timeline
showed a successful website receipt. Natural local demo request produced a
native generated form, confirmed the exact immutable v1 payload, and displayed
the unique fictional receipt in the real React demo panel at v2.
9 scripted model requests, 6 actual site tool calls, no external API-key leak,
no authenticated saved-role read, no paid search or real model inference.

- [Actual GrinderResume app route and directory](docs/evidence/integrated-agent-workspace.png)
- [Agent returns the actual app's public company link](docs/evidence/integrated-directory-agent.png)
- [BYOK/activity panel with real first-party website receipt](docs/evidence/integrated-activity-panel.png)
- [Native CRUSE form inside the actual app](docs/evidence/integrated-cruse-form.png)
- [Native immutable review in actual app](docs/evidence/integrated-cruse-review.png)
- [Real React demo panel shows the same unique local receipt](docs/evidence/integrated-shared-receipt.png)

The screenshots are actual captures from the real integrated route, not static
mockups. The model replies were scripted and are marked accordingly. Replay:

~~~powershell
node agentic-web/tools/check_integrated_workspace_browser.mjs C:\path\to\agentic-web-reference
npm test -- --run src/lib/agent-workspace-directory.test.ts
node --test "agentic-web/tests/*.test.mjs"
~~~

Official Cognizant Stage 1 scripted-only conformance also passed on the integrated route at http://127.0.0.1:8082/agent-workspace/. It observed 10 scripted model requests, the public company tool, declined native versioned review and declined TNJobs consent, and no key leakage. Public manifest/network/links send wildcard CORS while the app route itself does not. Native controls carry the optional official data-agent-check marks to distinguish them from the Shell's own settings.

TypeScript no-emit validation passed for the full actual app. Focused public
directory unit tests passed. No production deployment/build claim, no actual
private saved-role integration, no verified real-model external cross-site
turn, and no real employer submit action yet.
