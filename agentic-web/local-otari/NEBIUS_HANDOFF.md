# Private Nebius handoff (no spending yet)

The local Ollama/Otari setup remains unchanged. A separate Nebius credential must
be entered privately before any cloud request. The owner authorized a one-time
test with at most USD 0.10 of existing credits, not any subscription, top-up or
automatic charge. No paid call has been made.

In Token Factory, open the API keys page, create a key and copy it. Do not paste it
into ChatGPT, a command line, a project file or a Git commit. Open the existing
Ubuntu WSL terminal and run:

~~~bash
bash /mnt/d/octCoding/grindresume-agentic-web/agentic-web/local-otari/store-nebius-key.sh
~~~

The prompt is hidden; paste the key directly into that terminal. It creates only
a separate root-owned private file (0600) in the existing Otari local data area.
It never overwrites the existing local inference or master key. It does not
register a provider or make a request; it just informs you whether storage succeeded.
The file is outside Git. Do not print or share it.

Once the owner confirms the key is entered, the next steps are:

1. Verify current official model prices (both input and output; no estimates) and
   read model catalog using the scoped key. Do not send inference until price
   and cap are validated.
2. Add a separate local Otari hosted provider for the official OpenAI-compatible
   URL https://api.tokenfactory.nebius.com/v1/ and only the permitted model. The
   existing local Ollama provider and local-key configuration remain intact.
3. Create separate inference-only key restricted to the selected model and a
   maximum USD 0.10 non-recurring budget. Enforce strict request and token limits;
   do not proceed if hard maximum cost cannot be demonstrated. No paid fallback,
   no retries beyond the explicit bound, no search/code/MCP scopes, no top-ups.
4. Test one synthetic direct tool call, then one natural-language browser query
   with visitor consent, e.g. "Find three current data-entry job openings in
   Chennai and show me their original links." Do not reveal personal information.
   Confirm actual usage and grounded response. Save only sanitized evidence.

This credential-only step does not promise successful cloud model inference;
the local provider remains available even if the external credential is invalid.
