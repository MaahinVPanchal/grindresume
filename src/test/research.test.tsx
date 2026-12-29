import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ChatMarkdown } from "@/components/ChatMarkdown";
import { careerLink, listingKey, postingLink } from "@/lib/discovery";
import { atsJobs, rankRoles, workMode, payRange } from "@/lib/careers-harvest.server";
import { groundedReply, publicationDate, recent, type Evidence } from "@/lib/evidence";

afterEach(() => vi.unstubAllGlobals());

const source: Evidence = {
  kind: "news",
  title: "Company announcement",
  url: "https://example.com/news",
  checkedAt: "2026-12-29T07:15:03.000Z",
  published: "2026-12-20",
  content: "The team announced a new research lab in Paris.",
};

describe("Research evidence", () => {
  it("links supported excerpts, labels interpretation and rejects invented attribution", () => {
    const result = groundedReply(
      [
        "- [S1] The team announced a new research lab in Paris.",
        "- [S1] OpenAI created Stable Diffusion.",
        "- [S42] This source does not exist.",
        "## Analysis",
        "This could mean hiring in France. [S1]",
      ].join("\n"),
      [source],
    );
    expect(result).not.toMatch(/Stable Diffusion|S42/);
    expect(result).toContain("published 2026-12-20");
    expect(result).toContain("checked 2026-12-29 07:15:03 UTC");
    render(<ChatMarkdown content={result} />);
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", source.url);
    expect(screen.getByText(/AI analysis/)).toBeInTheDocument();
  });
  it("does not turn a retrieval timestamp into a publication date", () => {
    const now = Date.parse(source.checkedAt);
    expect(publicationDate("unknown", now)).toBeNull();
    expect(publicationDate("2027-01-01", now)).toBeNull();
    expect(recent(source, now)).toBe(true);
    expect(recent({ ...source, published: null }, now)).toBe(false);
    expect(recent({ ...source, published: "2024-06-01" }, now)).toBe(false);
    expect(groundedReply("## Analysis\nUnsubstantiated claim", [source])).not.toContain(
      "Unsubstantiated",
    );
  });
  it("renders Markdown tables with inline formatting and preserves code examples", () => {
    render(
      <ChatMarkdown
        content={
          "Before\n\n| Skill | Why |\n|:---|---:|\n| **SQL** | Data \\| reports |\n\n~~~\na | b\n--- | ---\n~~~"
        }
      />,
    );
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(2);
    expect(within(table).getByText("SQL").tagName).toBe("STRONG");
    expect(within(table).getByText("Data | reports")).toBeInTheDocument();
  });
});

describe("Listing provenance", () => {
  it.each(["blog", "about-us", "core-values", "careers/benefits", "blog/jobs"])(
    "separates %s from career portals",
    (path) => {
      expect(careerLink("https://circuithub.com/" + path)).toBe(false);
      expect(postingLink("https://circuithub.com/" + path)).toBe(false);
    },
  );
  it("keeps actual postings while removing index pages and tracking aliases", () => {
    expect(careerLink("https://circuithub.com/careers")).toBe(true);
    expect(postingLink("https://example.com/careers/jobs")).toBe(false);
    expect(postingLink("https://jobs.ashbyhq.com/acme/abc")).toBe(true);
    expect(listingKey("https://www.acme.test/jobs/a/?utm_source=page")).toBe(
      listingKey("https://acme.test/jobs/a"),
    );
    expect(listingKey("https://acme.test/jobs?gh_jid=12")).not.toBe(
      listingKey("https://acme.test/jobs?gh_jid=13"),
    );
    const links = Array.from({ length: 875 }, (_, i) => ({
      title: "Engineer " + i,
      snippet: "",
      url: "https://example.com/jobs/" + i,
    }));
    expect(rankRoles([...links, { title: "All jobs", snippet: "" }])).toHaveLength(875);
  });
  it("only labels explicit work arrangements and complete pay ranges", () => {
    expect(workMode("San Francisco")).toEqual({});
    expect(workMode("OnSite")).toEqual({ workMode: "On-site" });
    expect(payRange({ min: 90000, max: 125000 })).toEqual({});
    expect(payRange({ min: 90000, max: 125000, currency: "USD", interval: "year" })).toEqual({
      salary: "USD 90,000–125,000 / year",
    });
  });
  it("uses employer compensation and work mode from the board", async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jobs: [
          {
            title: "Engineer",
            jobUrl: "https://jobs.ashbyhq.com/acme/1",
            workplaceType: "Hybrid",
            compensation: { compensationTierSummary: "€70K – €90K" },
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetch);
    const jobs = await atsJobs("ashby", "acme");
    expect(fetch.mock.calls[0]?.[0]).toContain("includeCompensation=true");
    expect(jobs[0]).toMatchObject({ workMode: "Hybrid", salary: "€70K – €90K", via: "board" });
  });
});
