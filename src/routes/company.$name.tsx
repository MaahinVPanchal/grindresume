import { Button } from "@/components/Button";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Loader2, RefreshCw, ArrowLeft, FileText, AlertCircle } from "lucide-react";
import { z } from "zod";
import { challengeStage } from "@/lib/challenge-stage";
import { Shell } from "@/components/Shell";
import { ChatPanel } from "@/components/ChatPanel";
import { useKeys } from "@/lib/keys";
import { findCareers } from "@/lib/research.functions";
import { logoFor, cleanDomain, FEATURED } from "@/lib/companies";
import { SaveRole } from "@/components/SaveRole";
import { ApplicationBrief } from "@/components/ApplicationBrief";
import { companySlug, companyFromSlug, rememberCompany } from "@/lib/company-slug";
import { pageHead } from "@/lib/seo";

const search = z.object({
  domain: z.string().optional(),
  title: z.string().optional(),
  location: z.string().optional(),
});

export const Route = createFileRoute("/company/$name")({
  validateSearch: search,
  beforeLoad: ({ params, search }) => {
    const slug = companySlug(params.name);
    // If old ?domain= param is present or name was unslugified, remember company domain and 301 redirect
    if (search.domain || params.name !== slug) {
      if (search.domain&&!challengeStage) {
        rememberCompany(params.name, search.domain);
      }
      throw redirect({
        to: "/company/$name",
        params: { name: slug },
        search: {
          title: search.title || undefined,
          location: search.location || undefined,
        },
        statusCode: 301,
      });
    }
  },
  head: ({ params }) => {
    const info = companyFromSlug(params.name);
    return pageHead({
      title: `${info.name} careers & open roles — GrinderResume`,
      description: challengeStage?"Public company directory entry, not verified live openings.":`Official careers pages and current role listings at ${info.name}, researched live with Tavily and GrinderResume.`,
      path: `/company/${params.name}`,
    });
  },
  component: challengeStage?StageCompanyPage:CompanyPage,
});

function StageCompanyPage(){
 const {name:slug}=Route.useParams();const featured=FEATURED.find(([name])=>companySlug(name)===slug);const company={name:featured?.[0]??slug,domain:featured?.[1]};
 const domain=company.domain&&/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(company.domain)?company.domain:null;
 return <Shell><section className="mt-8 rounded-2xl glass p-6"><p className="text-xs uppercase text-muted-foreground">Public company directory</p><h1 className="mt-2 font-display text-4xl">{company.name}</h1><p className="mt-3 text-sm text-muted-foreground">This directory entry is not a claim of current vacancies. Paid legacy research is not enabled in GrindRelay.</p><div className="mt-5 flex flex-wrap gap-3">{domain&&<a href={"https://"+domain} target="_blank" rel="noreferrer" className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Visit company website <ExternalLink className="inline size-4"/></a>}<Link to="/agent-workspace" className="rounded-lg glass px-4 py-2">Search public job agents</Link><Link to="/agent-workspace" hash="company-directory" className="rounded-lg glass px-4 py-2">Back to Discover</Link></div></section></Shell>;
}
type Result = Awaited<ReturnType<typeof findCareers>>;

function CompanyPage() {
  const { name: slug } = Route.useParams();
  const { domain: searchDomain, title, location } = Route.useSearch();
  const info = useMemo(() => companyFromSlug(slug), [slug]);
  const name = info.name;
  const domain = searchDomain || info.domain;
  const keys = useKeys();
  const find = useServerFn(findCareers);
  const [res, setRes] = useState<Extract<Result, { ok: true }> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(30);
  const request = useRef<AbortController | null>(null);
  const [brief, setBrief] = useState("");
  const [trigger, setTrigger] = useState<{
    id: number;
    mode: "explore" | "match";
    text: string;
    target: string;
    url: string;
  }>();
  function ask(mode: "explore" | "match", r: { url: string; title: string }, text: string) {
    setTrigger({
      id: Date.now(),
      mode,
      target: `${r.title} at ${name}`.slice(0, 280),
      url: r.url,
      text,
    });
  }
  const focus = res?.roles.find((r) => r.url === trigger?.url);

  function invalidateRequest() {
    request.current?.abort();
  }

  async function run() {
    invalidateRequest();
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setElapsed(0);
    setLoading(true);
    try {
      const result = await find({
        signal: controller.signal,
        data: {
          apiKey: keys.tavily || undefined,
          company: name,
          domain: cleanDomain(domain),
          title,
          location,
        },
      });
      if (controller.signal.aborted) return;
      if (result.ok) {
        setRes(result);
        setError(result.warning);
      } else setError(result.error);
    } catch {
      if (!controller.signal.aborted)
        setError("Couldn’t check the job sources. Check your connection and retry.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    setRes(null);
    setTrigger(undefined);
    setBrief("");
    setFilter("");
    setLimit(30);
    void run();
    return () => {
      invalidateRequest();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys.tavily, name, domain, title, location]);
  useEffect(() => {
    if (!loading) return;
    const timer = setInterval(() => setElapsed((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [loading]);

  const all = res?.roles || [];
  const roles = all.filter((r) =>
    [r.title, r.snippet, r.workMode, r.salary]
      .join(" ")
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  const shown = roles.slice(0, limit);
  const board = all.filter((r) => r.via === "board").length;
  const direct = all.filter((r) => !r.via).length;
  const listings = res
    ? roles
        .filter((r) => !r.via || r.via === "board")
        .slice(0, 30)
        .map((r) => ({
          kind: "listing" as const,
          title: r.title,
          url: r.url,
          published: r.published,
          checkedAt: res.checkedAt,
          content: [r.title, r.snippet, r.salary, r.workMode].filter(Boolean).join(" · "),
        }))
    : [];

  return (
    <Shell>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg p-5">
            <div className="flex min-w-0 items-center gap-4">
              <Link
                to="/"
                className="text-muted-foreground hover:text-foreground"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
              {domain && (
                <img
                  src={logoFor(cleanDomain(domain))}
                  alt=""
                  className="h-10 w-10 rounded-lg bg-glass-strong p-1.5"
                />
              )}
              <div>
                <h1 className="font-display break-words text-4xl leading-tight">{name}</h1>
                <p className="mt-1 text-xs text-muted-foreground">
                  {title || location
                    ? `Ranked by ${[title, location].filter(Boolean).join(" · ")}`
                    : "All roles"}
                  {res?.ok && ` · checked ${new Date(res.checkedAt).toLocaleString()}`}
                </p>
              </div>
            </div>
            <Button
              onClick={run}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
          {loading && (
            <div className="rounded-lg glass p-5 text-sm">
              <p role="status" className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                {res ? "Refreshing listings…" : "Checking careers pages and job boards…"}
              </p>
              <progress
                aria-label="Checking job sources"
                className="mt-3 h-1 w-full accent-primary"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {elapsed}s elapsed ·{" "}
                {res
                  ? "Previous snapshot shown until the refresh finishes."
                  : "Large job boards can take longer to read."}
              </p>
            </div>
          )}
          {error && (
            <Notice signIn={/sign in|sign up/i.test(error)}>
              {error}
              <Button onClick={run} disabled={loading} className="ml-3 underline">
                Retry
              </Button>
            </Notice>
          )}

          {res && (
            <>
              <section className="space-y-4 rounded-lg px-5">
                {[
                  { label: "Career pages", pages: res.careerPages },
                  { label: "Company background", pages: res.companyPages },
                ].map(
                  (group) =>
                    group.pages.length > 0 && (
                      <div key={group.label}>
                        <h2 className="mb-2 text-sm font-semibold">{group.label}</h2>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {group.pages.map((p) => (
                            <a
                              key={p.url}
                              href={p.url}
                              target="_blank"
                              rel="noreferrer"
                              className="min-w-0 rounded-lg bg-glass-strong p-3 text-sm hover:bg-accent"
                            >
                              <span className="flex items-center justify-between gap-2">
                                <span className="truncate">{p.title}</span>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {p.url}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {p.published
                                  ? "Published " + p.published
                                  : "Publication date unknown"}
                              </span>
                            </a>
                          ))}
                        </div>
                      </div>
                    ),
                )}
              </section>

              <section className="rounded-lg p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Role listings · showing {shown.length} of {roles.length}
                    {filter.trim() ? " matches" : ""}
                  </h2>
                  <input
                    aria-label={`Filter open roles at ${name}`}
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setLimit(30);
                    }}
                    placeholder="Filter…"
                    className="h-9 rounded-lg bg-muted px-3 text-sm outline-none"
                  />
                </div>
                <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                  {all.length} unique listing links after removing duplicates and index pages ·{" "}
                  {direct} from careers pages · {board} from job boards ·{" "}
                  {all.length - direct - board} from search or site maps (unverified). Checked{" "}
                  {new Date(res.checkedAt).toLocaleString()}. One job may have several links. The
                  employer’s total may differ.
                </p>
                {roles.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    {all.length
                      ? "No matches. Try a different filter."
                      : "No listings found. Check the employer’s careers page."}
                  </p>
                )}
                <div className="space-y-2">
                  {shown.map((r) => (
                    <div
                      key={r.url}
                      className={`rounded-lg bg-glass-strong p-4 ${focus?.url === r.url ? "ring-2 ring-ring" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-medium">{r.title}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {r.source} ·{" "}
                            {r.via === "board"
                              ? "Job board"
                              : r.via
                                ? "Search lead · unverified"
                                : "Careers page"}
                            {r.published
                              ? ` · published ${r.published}`
                              : r.updated
                                ? ` · updated ${r.updated}`
                                : " · posting date unknown"}
                          </div>
                        </div>
                      </div>
                      {(r.salary || r.workMode) && (
                        <p className="mt-2 text-sm font-medium">
                          {[r.salary, r.workMode].filter(Boolean).join(" · ")}{" "}
                          <a
                            href={r.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs underline"
                          >
                            As listed
                          </a>
                        </p>
                      )}
                      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{r.snippet}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <SaveRole company={name} title={r.title} url={r.url} />
                        <Button
                          onClick={() => {
                            ask(
                              "explore",
                              r,
                              `Analyze ${r.title} at ${name}. Which responsibilities and skills does the posting explicitly require? Separate the evidence from your interpretation of day-to-day work.`,
                            );
                          }}
                          className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-primary-foreground"
                        >
                          <FileText className="h-3.5 w-3.5" /> Ask AI about this role
                        </Button>
                        <Button
                          onClick={() =>
                            ask(
                              "match",
                              r,
                              `Compare my resume with ${r.title} at ${name}. Show evidence for the match, identify gaps and suggest a practice plan.`,
                            )
                          }
                          className="flex items-center gap-1 rounded-lg bg-muted px-3 py-1.5"
                        >
                          Match my resume
                        </Button>
                        <Link
                          className="rounded-lg bg-muted px-3 py-1.5"
                          to="/quiz"
                          search={{ company: name, role: r.title, url: r.url }}
                        >
                          Start Fit Quiz
                        </Link>
                        <Button
                          className="rounded-lg bg-muted px-3 py-1.5"
                          onClick={() => setBrief(brief === r.url ? "" : r.url)}
                          aria-expanded={brief === r.url}
                        >
                          Application brief
                        </Button>
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 rounded-lg bg-muted px-3 py-1.5"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Source
                        </a>
                      </div>
                      {brief === r.url && (
                        <ApplicationBrief company={name} role={r.title} job={r.url} />
                      )}
                    </div>
                  ))}
                </div>
                {shown.length < roles.length && (
                  <Button
                    className="mt-4 w-full rounded-lg border p-3 text-sm"
                    onClick={() => setLimit((n) => n + 30)}
                  >
                    Show {Math.min(30, roles.length - shown.length)} more roles
                  </Button>
                )}
              </section>
            </>
          )}
        </div>
        <ChatPanel
          key={name}
          className="h-[calc(100vh-7rem)] lg:sticky lg:top-4"
          title={focus ? `Career Copilot · ${focus.title}` : `Career Copilot · ${name}`}
          context={`Company: ${name}. Listing links are a sample only. Do not extrapolate a company total.`}
          employer={{ name, domain: cleanDomain(domain), listings }}
          trigger={trigger}
          suggestions={[
            `Find the latest sourced roles at ${name}.`,
            `What is ${name} currently working on?`,
            `Which teams at ${name} have relevant openings?`,
          ]}
        />
      </div>
    </Shell>
  );
}

function Notice({ children, signIn: isSignIn }: { children: React.ReactNode; signIn: boolean }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/60 p-4 text-sm"
    >
      <AlertCircle className="h-5 w-5 text-muted-foreground" />
      <span className="flex-1">{children}</span>
      {isSignIn && (
        <Link
          to="/resume"
          className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
        >
          Sign in
        </Link>
      )}
    </div>
  );
}
