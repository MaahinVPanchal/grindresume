import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { listingKey } from "./discovery";
import { type Evidence, publicationDate, webUrl } from "./evidence";

const Cached = z.object({
  content: z.string().min(100).max(12000),
  published: z.string().nullable(),
});

// Share only the public posting text across a user's quiz and chat. Re-read private resume facts every turn.
export async function readPostings(
  userId: string | null,
  urls: string[],
  extract: (
    urls: string[],
  ) => Promise<{ results?: { url: string; raw_content?: string; published_date?: string }[] }>,
): Promise<Evidence[]> {
  const sources: Evidence[] = [];
  const cacheKey = (url: string) => "posting:" + url;
  if (userId) {
    const { data } = await supabaseAdmin
      .from("application_research")
      .select("cache_key,data,checked_at")
      .eq("user_id", userId)
      .in("cache_key", urls.map(cacheKey));
    for (const row of data || []) {
      const url = urls.find((u) => cacheKey(u) === row.cache_key);
      const age = Date.now() - Date.parse(row.checked_at);
      const cached = Cached.safeParse(row.data);
      if (url && cached.success && age >= 0 && age < 15 * 60_000) {
        sources.push({
          kind: "posting",
          title: "Selected job description",
          url,
          content: cached.data.content,
          published: publicationDate(cached.data.published),
          checkedAt: new Date(row.checked_at).toISOString(),
        });
      }
    }
  }
  const missing = urls.filter((url) => !sources.some((s) => s.url === url));
  if (missing.length) {
    const response = await extract(missing);
    const fresh: Evidence[] = [];
    for (const row of response.results || []) {
      if (!webUrl(row.url) || !row.raw_content?.trim()) continue;
      const url = missing.find((u) => listingKey(u) === listingKey(row.url));
      if (!url || fresh.some((s) => s.url === url)) continue;
      fresh.push({
        kind: "posting",
        title: "Selected job description",
        url,
        content: row.raw_content.slice(0, 12000),
        published: publicationDate(row.published_date),
        checkedAt: new Date().toISOString(),
      });
    }
    const cacheable = fresh.filter((s) => s.content.trim().length >= 100);
    if (userId && cacheable.length) {
      await supabaseAdmin.from("application_research").upsert(
        cacheable.map((s) => ({
          user_id: userId,
          cache_key: cacheKey(s.url),
          checked_at: s.checkedAt,
          data: { content: s.content, published: s.published },
        })),
        { onConflict: "user_id,cache_key" },
      );
    }
    sources.push(...fresh);
  }
  if (sources.length !== urls.length)
    throw new Error("A posting could not be read. Check the source link or retry.");
  return sources.map((s) => ({
    ...s,
    content: s.content.slice(0, Math.floor(12000 / urls.length)),
  }));
}
