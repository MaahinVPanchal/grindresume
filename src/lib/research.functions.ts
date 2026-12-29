import { createServerFn } from "@tanstack/react-start";
import { careerLink, listingKey, postingLink } from "./discovery";
import { publicationDate, webUrl } from "./evidence";
import type { HarvestedRole } from "./careers-harvest.server";
import { z } from "zod";

const NEBIUS_BASES = ["https://api.tokenfactory.nebius.com/v1", "https://api.studio.nebius.com/v1"];

// A direct careers-page hit may not need search. Validate personal keys before skipping the free allowance.
async function checkTavilyKey(key: string) {
  const response = await fetch("https://api.tavily.com/usage", {
    signal: AbortSignal.timeout(6000),
    headers: { Authorization: `Bearer ${key}` },
  });
  await response.body?.cancel();
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? "Tavily rejected this API key."
        : "Could not verify your Tavily key. Please retry.",
    );
}

async function tavily(path: string, key: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.tavily.com/${path}`, {
    method: "POST",
    signal: AbortSignal.timeout(12000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const t = await res.text();
    if (res.status === 401) throw new Error("Tavily rejected this API key.");
    if (res.status === 432 || res.status === 433)
      throw new Error("Tavily usage limit reached for this key.");
    throw new Error(`Tavily error ${res.status}: ${t.slice(0, 200)}`);
  }
  return res.json();
}

type TResult = {
  title: string;
  url: string;
  content: string;
  score?: number;
  published_date?: string;
};

const JOB_BOARDS = [
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "workdayjobs.com",
  "myworkdayjobs.com",
  "smartrecruiters.com",
  "workatastartup.com",
  "ycombinator.com",
];

export const validateTavily = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ apiKey: z.string().min(5) }).parse(d))
  .handler(async ({ data }) => {
    try {
      await checkTavilyKey(data.apiKey.trim());
      return { ok: true as const };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  });

export const findCareers = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        apiKey: z.string().optional(),
        company: z.string().min(1).max(120),
        domain: z.string().max(200).optional(),
        title: z.string().max(120).optional(),
        location: z.string().max(120).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      const demo = await import("./demo.server");
      if (data.apiKey?.trim()) await checkTavilyKey(data.apiKey.trim());
      else await demo.useCompanyDiscovery(data.company, data.domain);
      const { rejectReason, matcher } = await import("./role-match");
      const { harvestCareersPage, atsBoards, atsJobs, rankRoles } =
        await import("./careers-harvest.server");
      const company = data.company.trim();
      const domain = data.domain
        ?.toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .split("/")[0];
      const matches = matcher(company, domain);
      const authenticated = !data.apiKey?.trim() || !!(await demo.getAuthUserId());
      const own = (url: string) => {
        if (!webUrl(url)) return false;
        const h = new URL(url).hostname;
        return domain
          ? h === domain || h.endsWith("." + domain)
          : matches(h.split(".").slice(0, -1).join(" "));
      };
      const pages = new Map<string, { title: string; url: string; published: string | null }>();
      const attempted = new Set<string>();
      const found = new Map<string, HarvestedRole>();
      const add = (r: HarvestedRole) => {
        if (!r.title || !webUrl(r.url)) return;
        const key = listingKey(r.url);
        if (!found.has(key) || r.via === "board") found.set(key, r);
      };
      async function readPage(url: string) {
        if (!authenticated || attempted.has(url)) return;
        attempted.add(url);
        const page = await harvestCareersPage(url).catch(() => null);
        if (!page) return;
        if (careerLink(page.finalUrl))
          pages.set(listingKey(page.finalUrl), {
            title: company + " careers",
            url: page.finalUrl,
            published: null,
          });
        page.roles.forEach(add);
      }
      if (domain && /^[a-z0-9.-]+$/.test(domain)) await readPage(`https://${domain}/careers`);
      let warning = "";
      if (found.size < 20) {
        try {
          const key = await demo.demoKey(data.apiKey?.trim(), "TAVILY_API_KEY", "search");
          const official = await tavily("search", key, {
            query: `${company} official careers page jobs`,
            max_results: 6,
            ...(domain ? { include_domains: [domain] } : {}),
          });
          const portals: string[] = [];
          for (const r of (official.results || []) as TResult[]) {
            if (!own(r.url)) continue;
            const u = new URL(r.url);
            if (careerLink(r.url) && u.pathname.split("/").filter(Boolean).length <= 1)
              portals.push(r.url);
            pages.set(listingKey(r.url), {
              title: r.title,
              url: r.url,
              published: publicationDate(r.published_date),
            });
          }
          if (domain) portals.push(`https://www.${domain}/careers`);
          await Promise.all(
            [...new Set(portals)]
              .filter((p) => !attempted.has(p))
              .slice(0, 2)
              .map(readPage),
          );
          if (found.size < 20) {
            const kw = [data.title, data.location].filter(Boolean).join(" ") || "jobs";
            const start = portals[0] || [...attempted][0];
            const [site, ats, map] = await Promise.allSettled([
              domain
                ? tavily("search", key, {
                    query: `"${company}" ${kw} job opening`,
                    max_results: 10,
                    include_domains: [domain],
                  })
                : Promise.resolve(null),
              tavily("search", key, {
                query: `"${company}" job opening ${kw}`,
                max_results: 15,
                include_domains: JOB_BOARDS,
              }),
              start && found.size < 5
                ? tavily("map", key, { url: start, max_depth: 2, limit: 120 })
                : Promise.resolve(null),
            ]);
            if ([site, ats, map].some((r) => r.status === "rejected"))
              warning = "Some job sources didn’t respond. Results may be incomplete.";
            const searched = [site, ats]
              .flatMap((r) =>
                r.status === "fulfilled" ? ((r.value?.results || []) as TResult[]) : [],
              )
              .filter((r) => postingLink(r.url) && !rejectReason(r, company, domain));
            const boards = atsBoards(searched.map((r) => r.url).join(" "))
              .filter((b) => matches(b.slug))
              .slice(0, 2);
            await Promise.all(
              boards.map(async (b) => (await atsJobs(b.kind, b.slug).catch(() => [])).forEach(add)),
            );
            for (const r of searched)
              add({
                title: r.title,
                url: r.url,
                snippet: r.content?.slice(0, 400) || "",
                source: new URL(r.url).hostname,
                published: publicationDate(r.published_date),
                via: "search",
              });
            if (map.status === "fulfilled")
              for (const url of (map.value?.results || []) as string[]) {
                if (!own(url) || !postingLink(url)) continue;
                const u = new URL(url);
                add({
                  title: (u.pathname.split("/").filter(Boolean).at(-1) || "").replace(
                    /[-_]+/g,
                    " ",
                  ),
                  url,
                  snippet: "",
                  source: u.hostname,
                  published: null,
                  via: "map",
                });
              }
          }
        } catch (error) {
          if (!found.size) throw error;
          warning = "Additional sources could not be checked. Showing partial results.";
        }
      }
      const roles = rankRoles([...found.values()], data.title, data.location);
      if (!roles.length && warning) throw new Error(warning);
      const sources = [...pages.values()].filter((p) => !found.has(listingKey(p.url)));
      return {
        ok: true as const,
        warning,
        careerPages: sources.filter((p) => careerLink(p.url)),
        companyPages: sources.filter((p) => !careerLink(p.url)),
        roles,
        checkedAt: new Date().toISOString(),
      };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  });

export const extractPage = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({ apiKey: z.string().optional(), url: z.string().url().max(2000).refine(webUrl) })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      const demo = await import("./demo.server");
      const { readPostings } = await import("./posting-research.server");
      const [posting] = await readPostings(await demo.getAuthUserId(), [data.url], async (urls) => {
        const key = await demo.demoKey(data.apiKey, "TAVILY_API_KEY", "extract");
        return tavily("extract", key, { urls });
      });
      if (!posting) throw new Error("The job could not be read.");
      return { ok: true as const, content: posting.content, checkedAt: posting.checkedAt };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  });

/* ---------------- YC ---------------- */
type YC = {
  id: number;
  name: string;
  slug: string;
  website: string;
  small_logo_thumb_url: string;
  one_liner: string;
  batch: string;
  industry: string;
  all_locations: string;
  team_size: number | null;
  isHiring: boolean;
  status: string;
};
let ycCache: { at: number; data: YC[] } | null = null;

export const searchYC = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        q: z.string().max(100).default(""),
        hiring: z.boolean().default(true),
        industry: z.string().max(60).default(""),
        page: z.number().int().min(1).max(500).default(1),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      if (!ycCache || Date.now() - ycCache.at > 6 * 3600_000) {
        const res = await fetch("https://yc-oss.github.io/api/companies/all.json");
        if (!res.ok) throw new Error("YC directory unavailable");
        ycCache = { at: Date.now(), data: await res.json() };
      }
      const q = data.q.toLowerCase().trim();
      const list = ycCache.data.filter(
        (c) =>
          c.status !== "Inactive" &&
          (!data.hiring || c.isHiring) &&
          (!data.industry || c.industry === data.industry) &&
          (!q ||
            c.name.toLowerCase().includes(q) ||
            (c.one_liner || "").toLowerCase().includes(q) ||
            (c.industry || "").toLowerCase().includes(q)),
      );
      const industries = Array.from(
        new Set(ycCache.data.map((c) => c.industry).filter(Boolean)),
      ).sort();
      return {
        ok: true as const,
        total: list.length,
        industries,
        page: data.page,
        pageSize: 60,
        companies: list.slice((data.page - 1) * 60, data.page * 60).map((c) => ({
          name: c.name,
          slug: c.slug,
          website: c.website,
          logo: c.small_logo_thumb_url,
          oneLiner: c.one_liner,
          batch: c.batch,
          industry: c.industry,
          location: c.all_locations,
          teamSize: c.team_size,
          hiring: c.isHiring,
        })),
      };
    } catch (e) {
      return {
        ok: false as const,
        error: (e as Error).message,
        companies: [],
        industries: [],
        total: 0,
      };
    }
  });

/* ---------------- Nebius ---------------- */
export const listNebiusModels = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ apiKey: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    const key = data.apiKey || process.env["NEBIUS_API_KEY"];
    if (!key)
      return { ok: false as const, error: "Add your Nebius API key in Settings.", models: [] };
    let lastErr = "";
    for (const base of NEBIUS_BASES) {
      try {
        const res = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` } });
        if (!res.ok) {
          lastErr =
            res.status === 401 ? "Nebius rejected this API key." : `Nebius error ${res.status}`;
          continue;
        }
        const j = await res.json();
        const models = ((j.data || []) as { id: string }[]).map((m) => m.id).sort();
        return { ok: true as const, models };
      } catch (e) {
        lastErr = (e as Error).message;
      }
    }
    return { ok: false as const, error: lastErr, models: [] };
  });
