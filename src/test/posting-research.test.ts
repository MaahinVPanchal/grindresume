import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ eq: vi.fn(), read: vi.fn(), write: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({ select: () => ({ eq: db.eq }), upsert: db.write }),
  },
}));
import { readPostings } from "@/lib/posting-research.server";

const url = "https://example.org/jobs/engineer";
const text = "Build and maintain the data infrastructure. ".repeat(4);
beforeEach(() => {
  vi.clearAllMocks();
  db.eq.mockReturnValue({ in: db.read });
});
describe("Owner-specific job text", () => {
  it("keeps the checked time and deduplicates a recent posting across quiz and chat", async () => {
    const checkedAt = new Date(Date.now() - 20000).toISOString();
    db.read.mockResolvedValue({
      data: [
        {
          cache_key: "posting:" + url,
          data: { content: text, published: null },
          checked_at: checkedAt,
        },
      ],
    });
    const fetch = vi.fn();
    const posts = await readPostings("owner", [url], fetch);
    expect(db.eq).toHaveBeenCalledWith("user_id", "owner");
    expect(posts[0]).toMatchObject({ content: text, checkedAt, published: null });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("refreshes old entries and avoids attributing another page to the role", async () => {
    db.read.mockResolvedValue({
      data: [
        {
          cache_key: "posting:" + url,
          data: { content: "Old ".repeat(40), published: null },
          checked_at: "2020-01-01",
        },
      ],
    });
    const fetch = vi.fn().mockResolvedValue({ results: [{ url, raw_content: text }] });
    expect((await readPostings("owner", [url], fetch))[0]?.content).toEqual(text);
    expect(db.write).toHaveBeenCalledWith(
      [expect.objectContaining({ user_id: "owner", cache_key: "posting:" + url })],
      { onConflict: "user_id,cache_key" },
    );
    await expect(
      readPostings(null, [url], async () => ({
        results: [{ url: "https://example.org/blog", raw_content: text }],
      })),
    ).rejects.toThrow("could not be read");
    expect(db.write).toHaveBeenCalledTimes(1);
  });
});
