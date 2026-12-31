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
