import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { type Evidence, webUrl, publicationDate, recent } from "./evidence";
import { validateSaved, resumeBlocks } from "./resume-model";

// Deep research for chat: gathers selected-resume facts plus live Tavily role/company sources.
// Signed-in users get free research powered by the server key; BYOK users can research anytime.
export const deepResearch = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        resumeId: z.string().uuid().optional(),
        target: z.string().max(300),
        company: z.string().max(120).optional(),
        domain: z.string().max(200).optional(),
        current: z.boolean().optional(),
        topic: z
          .enum([
            "products and research",
            "hiring and careers",
            "leadership",
            "funding",
            "company updates",
          ])
          .optional(),
        roles: z.array(z.string().url().max(2000).refine(webUrl)).max(3).optional(),
        tavilyKey: z.string().optional(),
        nebiusKey: z.string().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      const { getAuthUserId } = await import("./demo.server");
      const uid = await getAuthUserId();
      if (!uid && !data.tavilyKey) {
        return {
          ok: false as const,
          error: "Sign in to use deep research for free, or add your own Tavily key in Settings.",
        };
      }
      let resume = "";
      if (data.resumeId) {
        if (!uid) return { ok: false as const, error: "Sign in to use your saved resume." };
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row, error } = await supabaseAdmin
          .from("resumes")
          .select("data")
          .eq("id", data.resumeId)
          .eq("user_id", uid)
          .single();
        const r = validateSaved(row?.data);
        if (error || !r)
          return { ok: false as const, error: "The selected resume could not load." };
        resume = JSON.stringify(resumeBlocks(r)).slice(0, 12000);
      }
      const sources: Evidence[] = [];
      const target = data.target.trim();
      if (target || data.roles?.length) {
        let key: string;
        try {
          key = await (
            await import("./demo.server")
          ).demoKey(data.tavilyKey, "TAVILY_API_KEY", "research");
        } catch (e) {
          return { ok: false as const, error: (e as Error).message };
        }
        const call = async (path: string, body: Record<string, unknown>) => {
          const res = await fetch(`https://api.tavily.com/${path}`, {
            method: "POST",
            signal: AbortSignal.timeout(12000),
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (!res.ok)
            throw new Error(
              res.status === 401
                ? "Tavily rejected this API key."
                : `Tavily research failed (${res.status}).`,
            );
          return res.json();
        };
        const urls = data.roles?.length
          ? data.roles
          : /^https?:\/\/\S+$/.test(target)
            ? [target]
            : [];
        if (urls.length) {
          const { readPostings } = await import("./posting-research.server");
          sources.push(
            ...(await readPostings(uid, [...new Set(urls)], (missing) =>
              call("extract", { urls: missing }),
            )),
          );
        }
        if (!urls.length || data.resumeId) {
          // Never send the conversation or candidate evidence to a search provider.
          const query = `${data.company || target} ${data.topic || "role requirements and company news"}`;
          const results = await Promise.allSettled([
            call("search", {
              query,
              max_results: 5,
              search_depth: "advanced",
              ...(data.domain ? { include_domains: [data.domain] } : {}),
              ...(data.current ? { time_range: "year" } : {}),
            }),
            call("search", { query, max_results: 5, topic: "news", time_range: "year" }),
          ]);
          for (const [index, result] of results.entries()) {
            if (result.status !== "fulfilled") continue;
            for (const s of result.value.results || []) {
              if (!webUrl(s.url) || !s.content || sources.some((x) => x.url === s.url)) continue;
              const source: Evidence = {
                title: String(s.title).slice(0, 200),
                url: s.url,
                kind: index ? "news" : "company",
                content: String(s.content).slice(0, 1500),
                published: publicationDate(s.published_date),
                checkedAt: new Date().toISOString(),
              };
              if (!data.current || recent(source)) sources.push(source);
            }
          }
          if (!sources.length && results.every((r) => r.status === "rejected"))
            throw new Error("Live research failed. Please retry.");
          sources.sort((a, b) =>
            a.kind === "posting" || b.kind === "posting"
              ? 0
              : (b.published || "").localeCompare(a.published || ""),
          );
        }
        if (!sources.length)
          throw new Error(
            data.current
              ? "No dated sources from the past year were found. I can’t verify a current answer."
              : "No usable sources were found. Try a more specific target.",
          );
      }
      let match: { score: number; model: string } | null = null;
      const nkey = data.nebiusKey || process.env["NEBIUS_API_KEY"];
      if (resume && sources.length && nkey)
        match = await embedMatch(
          nkey,
          resume,
          sources
            .map((s) => s.content)
            .join("\n")
            .slice(0, 8000),
        ).catch(() => null);
      const contextText =
        "When assessing fit, explain strengths, missing evidence and practice recommendations in the analysis section. Use only candidate-provided resume facts for experience. Do not invent motivation or credentials." +
        (resume
          ? `\n\n--- RESUME (candidate facts) ---\n${resume}`
          : "\n\nNo resume selected: ask the user for evidence before claiming any experience.") +
        (match
          ? `\n\nSemantic resume-to-role similarity (Nebius embeddings, ${match.model}): ${match.score}%. Mention it briefly as an indicator, not a verdict.`
          : "");
      return {
        ok: true as const,
        context: contextText,
        sources,
        sourceCount: sources.length,
        resumeUsed: !!resume,
        match,
      };
    } catch (e) {
      return {
        ok: false as const,
        error: e instanceof Error ? e.message : "Deep research is unavailable.",
      };
    }
  });

const BASES = ["https://api.tokenfactory.nebius.com/v1", "https://api.studio.nebius.com/v1"];
/** Cosine similarity between resume and role text using a Nebius embedding model. */
async function embedMatch(key: string, a: string, b: string) {
  for (const base of BASES) {
    const h = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    const list = await fetch(`${base}/models`, { signal: AbortSignal.timeout(5000), headers: h })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (!list) continue;
    const ids = ((list.data || []) as { id: string }[]).map((m) => m.id);
    const model = ids.find((id) => /embed|bge|e5-|gte/i.test(id));
    if (!model) return null;
    const res = await fetch(`${base}/embeddings`, {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      headers: h,
      body: JSON.stringify({ model, input: [a.slice(0, 6000), b.slice(0, 6000)] }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    const [x, y] = [j.data?.[0]?.embedding as number[], j.data?.[1]?.embedding as number[]];
    if (!x || !y) return null;
    let d = 0,
      nx = 0,
      ny = 0;
    for (let i = 0; i < x.length; i++) {
      const xi = x[i] ?? 0,
        yi = y[i] ?? 0;
      d += xi * yi;
      nx += xi * xi;
      ny += yi * yi;
    }
    return { score: Math.round((d / Math.sqrt(nx * ny)) * 100), model };
  }
  return null;
}
