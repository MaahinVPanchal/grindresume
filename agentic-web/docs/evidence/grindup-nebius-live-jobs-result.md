# Recorded genuine Nebius BYOK trial – 31 Dec 2026
This is the sanitized observed browser-harness output, **not a simulated screenshot**. Natural visitor prompt: "Find three current research internship openings and show me their original employer job links." No tool name or schema in the prompt.

- Real provider: Qwen/Qwen3-30B-A3B-Instruct-2507 through local Otari, pinned provider model.
- HTTP 200 inference requests: 2; input request body sizes 14,666 and 18,015 bytes.
- User consent approved once before external public job read.
- Browser native tool trace: website_search_public_job_agents, status ok; action receipt succeeded, result.ok true, source Farro Jobs.
- Actual same-origin public A2A adapter /api/agent-jobs returned HTTP 200.
- No Authorization observed on non-router browser requests; the protected actual Nebius key was only in Otari, and temporary scoped key only in the loopback guard.
- Settled usage verified from local Otari: 7,826 total tokens, USD $0.000856 (request 1 cost $0.000328, request 2 cost $0.000528), zero reserved. Non-recurring budget $0.009, three request maximum, strict body/512 output-token limits. Temporary paid key and provider disabled afterward; Ollama restored unchanged.
- The last test assertion failed: the harness flagged its synthetic browser proxy key in a local request header indicator. The recorded flags did not include the header name; do not claim that original assertion passed. Public API was hardened to omit credentials and referrer, reject Authorization, and subsequent free scripted browser test confirmed authorization false, empty keyIn and empty cookies on the real A2A request. No further billed calls.
- Captured final answer text (the harness extracts link labels, not href values):

Here are three current research internship openings with their original employer job links:

2027 Summer Intern, Security Research Engineer (KNOX)
Company: Samsung Research America Internship
Location: 665 Clyde Avenue, Mountain View, CA, USA
Apply Here: Apply for this role

2027 Summer Intern, Agentic Browser Research Engineer
Company: Samsung Research America Internship
Location: 665 Clyde Avenue, Mountain View, CA, USA
Apply Here: Apply for this role

2027 Summer Intern, SoC Modeling
Company: Samsung Research America Internship
Location: 665 Clyde Avenue, Mountain View, CA, USA
Apply Here: Apply for this role

Note: These are provider-reported listings. Always verify eligibility and application requirements directly on the employer’s site. No real application was submitted through this assistant.

Actual browser trace request id d6f6057b-2096-4251-a6a6-6273a10298b4:0. The genuine model selected the capability and summarized the real returned listings. Do not treat listings as independently verified open or available. The paid screenshot captured the page at the top rather than the chat answer and is not included as proof. The separately attached screenshot grindup-live-public-jobs-scripted-privacy.png is a genuine live public read with a clearly labeled scripted model, not the paid model answer.
