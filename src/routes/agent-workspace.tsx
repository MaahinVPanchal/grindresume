import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Building2, Network, Search, ShieldCheck, BookmarkPlus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { GrindUpApplicationForm } from "@/components/GrindUpApplicationForm";
import { grindupActions } from "@/lib/grindup-actions";
import type { PublicRole } from "@/lib/grindup";
import { publicJobAgentAction } from "@/lib/public-job-agent-action";
import { LiveAgentJobs } from "@/components/LiveAgentJobs";
import { challengeStage, publicBrand } from "@/lib/challenge-stage";
import { Shell } from "@/components/Shell";
import { Button } from "@/components/Button";
import { companyLink } from "@/lib/company-slug";
import { pageHead } from "@/lib/seo";
import { publicCompanyDirectoryAction, publicCompanyDirectorySize, searchPublicCompanyDirectory } from "@/lib/agent-workspace-directory";

const runtimeBase = "/agent-workspace";
export const Route = createFileRoute("/agent-workspace")({
  head: () => {
    const head = pageHead({
      title: "Agent Workspace - "+publicBrand,
      description: challengeStage?"GrindRelay: independent public job-agent discovery, opt-in employer applications. Built for the Open Agentic Web Challenge.":"Explore the public company directory, consented agent collaboration and an isolated fictional application review.",
      path: "/agent-workspace",
      noindex: true,
    });
    return { ...head, links: [...head.links, { rel: "stylesheet", href: runtimeBase + "/activity.css" }] };
  },
  component: AgentWorkspacePage,
});

type FixtureRole = { id: string; company: string; title: string; region: string };
type DemoIntent = { receiptId: string; id: string; roleTitle: string; availability: string; source: string; reviewedWorkspaceVersion: number; committedWorkspaceVersion: number; status: string };
type DemoWorkspace = { fictional: true; workspaceVersion: number; savedRoles: FixtureRole[]; intent: DemoIntent | null };
type DemoModule = {
  readWorkspace: () => DemoWorkspace;
  subscribeWorkspace: (callback: () => void) => () => void;
  saveDemoRole: (id: string) => unknown;
  removeDemoRole: (id: string) => unknown;
};
type RuntimeHandle = {
  engine: { resetHistory: () => void; sandbox?: { dispose: () => void }; onConsent?: (...args: unknown[]) => unknown; onActionConfirm?: (...args: unknown[]) => unknown };
  trace: unknown;
  actions: { register: (definition: unknown) => unknown };
};
type ActivityHandle = { dispose: () => void; setDiagnosticMode: (value?: boolean) => void };
type RuntimeWindow = Window & { __nsweb?: { engine: RuntimeHandle["engine"] }; __grinderActivity?: ActivityHandle };

function AgentWorkspacePage() {
  const [query, setQuery] = useState("");
  const [applicationRole,setApplicationRole]=useState<PublicRole|null>(null);
  const [userId,setUserId]=useState<string|null>(null),[authReady,setAuthReady]=useState(false);
  useEffect(()=>{let active=true;void supabase.auth.getSession().then(({data})=>{if(active){setUserId(data.session?.user.id??null);setAuthReady(true);}});const {data}=supabase.auth.onAuthStateChange((_e,session)=>{if(active){setUserId(session?.user.id??null);setAuthReady(true);}});return()=>{active=false;data.subscription.unsubscribe();};},[]);
  const companies = searchPublicCompanyDirectory(query, 6);
  const [demo, setDemo] = useState<DemoWorkspace | null>(null);
  const [fixtures, setFixtures] = useState<FixtureRole[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const demoApi = useRef<DemoModule | null>(null);
  const appRoot = useRef<HTMLDivElement>(null);
  const activityRoot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = appRoot.current, activity = activityRoot.current;
    if (!mount || !activity) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let runtime: RuntimeHandle | undefined;
    let panel: ActivityHandle | undefined;
    const global = window as RuntimeWindow;
    const base = new URL(runtimeBase + "/", location.origin).href;
    // These public modules are generated from the one canonical portable runtime
    // by vite.config.ts. Do not bundle a second copy, iframe, account or resume.
    const load = (file: string) => import(/* @vite-ignore */ new URL(file, base).href);
    const clearRuntime = () => {
      panel?.dispose();
      if (runtime) {
        runtime.engine.onConsent = async () => "decline";
        runtime.engine.onActionConfirm = async () => false;
        runtime.engine.resetHistory();
        runtime.engine.sandbox?.dispose();
      }
      if (global.__nsweb?.engine === runtime?.engine) delete global.__nsweb;
      if (global.__grinderActivity === panel) delete global.__grinderActivity;
    };
    void (async () => {
      try {
        const [workspace, data, native, activityModule] = await Promise.all([
          load("workspace.js"), load("data.js"), load("runtime/index.js"), load("activity-panel.js"),
        ]);
        if (cancelled) return;
        const adapter = workspace as DemoModule;
        demoApi.current = adapter;
        setFixtures(data.jobs as FixtureRole[]);
        setDemo(adapter.readWorkspace());
        unsubscribe = adapter.subscribeWorkspace(() => {
          if (!cancelled) setDemo(adapter.readWorkspace());
        });
        // The runtime imports the very same workspace module via this URL.
        runtime = await native.boot(mount, {
          originUrl: base,
          sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href,
        }) as RuntimeHandle;
        if (cancelled) { clearRuntime(); return; }
        // Register a live site-owned read capability over the real app's public
        // FEATURED data. It has no access to Supabase, persisted saved roles,
        // resume state, app API keys, email or private session context.
        runtime.actions.register(publicCompanyDirectoryAction);
        runtime.actions.register(publicJobAgentAction);
        for(const action of grindupActions(role=>{if(!cancelled){setApplicationRole(role);requestAnimationFrame(()=>document.querySelector("[data-grindup-private-form]")?.scrollIntoView({block:"center"}));}}))runtime.actions.register(action);
        // Official optional conformance marks identify the actual native controls,
        // avoiding other key/chat controls in the surrounding application Shell.
        for (const [selector, role] of [["#ns-key", "key"], ["#ns-apply", "key-save"], ["#ns-input", "input"], ["#ns-send", "send"]] as const) {
          mount.querySelector(selector)?.setAttribute("data-agent-check", role);
        }
        panel = activityModule.mountActivityPanel({ engine: runtime.engine, trace: runtime.trace, root: activity }) as ActivityHandle;
        global.__grinderActivity = panel;
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      unsubscribe?.();
      demoApi.current = null;
      // Fail closed for future consent/review on a detached route. If an actual
      // modal is open, allow the existing native cancel control to resolve it.
      const dialog = document.querySelector("dialog[open]");
      if (dialog?.textContent?.includes("record_demo_intent")) {
        [...dialog.querySelectorAll("button")].find((button) => button.textContent === "Cancel")?.click();
      }
      for (const button of mount.querySelectorAll(".ns-consent-actions button")) {
        if (button.textContent === "Decline" && button instanceof HTMLButtonElement) button.click();
      }
      clearRuntime();
    };
  }, []);

  return <Shell>
    <div className={challengeStage?"agent-workspace-route space-y-5 py-5 sm:py-6":"agent-workspace-route space-y-7 py-8 sm:py-10"}>
      <section className={challengeStage?"relay-hero":"max-w-4xl"}>
        <div className={challengeStage?"relay-hero-copy":""}>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><Network className="size-4" /> Open Agentic Web · Research preview</p>
        <h1 className="mt-3 font-display text-5xl leading-tight sm:text-6xl">{challengeStage?<>Find your<br/>next role<span className="relay-title-period">.</span></>:"Agent Workspace"}</h1>
        <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{challengeStage?"Independent job agents. Real opportunities. Your career, on your terms.":"Discover live job agents, find actual employer listings and prepare applications inside "+publicBrand+"."}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {challengeStage&&<a href="#live-agent-jobs" className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">Explore opportunities</a>}<a href="#company-directory" className={challengeStage?"rounded-full glass px-5 py-2.5 text-sm font-medium hidden sm:inline-flex":"hidden"}>Company directory</a><a href="#agent-app" className={challengeStage?"rounded-full glass px-5 py-2.5 text-sm font-medium":"rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"}>Agent assistant</a>
          <Link to="/grindup" className="rounded-full glass px-4 py-2.5 text-sm font-medium">Employer applications <ArrowUpRight className="inline size-3" /></Link>
          {!challengeStage&&<Link to="/saved" className="rounded-full glass px-4 py-2.5 text-sm font-medium">Your private Saved roles <ArrowUpRight className="inline size-3" /></Link>}
          {!challengeStage&&<Link to="/resume" className="rounded-full glass px-4 py-2.5 text-sm font-medium">Your private Resume <ArrowUpRight className="inline size-3" /></Link>}
        </div>
        </div>
        {challengeStage&&<div className="relay-hero-side" aria-label="GrindRelay visual identity"><div className="relay-art-meta"><span>GRINDRELAY / FIG. 01</span><span>OPEN PROTOCOL</span></div><div className="relay-orbit-art"><svg viewBox="0 0 500 300" role="img" aria-label="Abstract editorial illustration of independent points connected in an orbital network; not live telemetry."><defs><pattern id="relay-grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#d5d6c8" strokeWidth=".6"/></pattern></defs><rect x="0" y="0" width="500" height="300" fill="url(#relay-grid)" opacity=".6"/><g fill="none" stroke="#535d47" strokeWidth=".8" opacity=".52"><ellipse cx="250" cy="150" rx="179" ry="83" transform="rotate(-24 250 150)"/><ellipse cx="250" cy="150" rx="171" ry="70" transform="rotate(32 250 150)"/><ellipse cx="250" cy="150" rx="94" ry="130" transform="rotate(48 250 150)"/><path d="M32 204C105 271 249 236 371 100S481 68 477 153"/><path d="M71 84C141 22 268 60 360 187S441 274 487 229"/></g>{[0,1,2,3,4].flatMap(r=>Array.from({length:24+r*3},(_,i)=>{const a=i/(24+r*3)*Math.PI*2+r*.24;const angle=-.50+r*.32;const x=(132+r*11)*Math.cos(a),y=(47+r*13)*Math.sin(a);const cx=250+x*Math.cos(angle)-y*Math.sin(angle),cy=150+x*Math.sin(angle)+y*Math.cos(angle);return <circle key={r+":"+i} cx={cx} cy={cy} r={i%9===0?3.8:1.4+(i%3)*.36} fill={i%7===0?"#6b754e":"#21372a"} opacity={.55+(i%4)*.12}/>;}))}<circle cx="250" cy="150" r="37" fill="#d5e874" stroke="#21372a" strokeWidth="1.2"/><circle cx="250" cy="150" r="8" fill="#21372a"/><circle cx="395" cy="74" r="13" fill="#d3a945" stroke="#21372a" strokeWidth="1.2"/><circle cx="112" cy="214" r="8" fill="#21372a"/><path d="M250 150L395 74M250 150L112 214" stroke="#21372a" strokeWidth=".75" strokeDasharray="3 5" fill="none"/><path d="M20 280h25M20 280v-25M480 20h-25M480 20v25" stroke="#21372a" strokeWidth="1" fill="none"/></svg></div><div className="relay-art-caption"><span><b>Independent by design.</b><br/>A network of possibilities.</span><span>Illustration / not live telemetry</span></div></div>}
      </section>

      {challengeStage&&<LiveAgentJobs/>}
      <section className="rounded-2xl glass p-5 sm:p-6" aria-label="Privacy boundary">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 size-6 shrink-0 text-foreground" />
          <div>
            <h2 className="font-semibold">Your account data stays separate</h2>
            <p className="mt-1 text-sm text-muted-foreground">The assistant can search public company and opted-in employer catalogs, open a private GrindUp application form, use explicitly approved public peer lookups, and change only the fictional demo workspace. It never reads your signed-in saved roles, résumé, account details or the app’s API keys. This preview requires its own visitor model configuration. Do not paste personal information into the chat.</p>
            <p className="mt-2 text-sm font-medium">Chat cannot submit an application. Only the signed-in visitor can review and explicitly confirm the private first-party GrindUp form. No automatic paid job searches or hidden account access.</p>
          </div>
        </div>
      </section>

      {!challengeStage&&<LiveAgentJobs />}
      <section id="company-directory" className="scroll-mt-24 rounded-2xl glass p-5 sm:p-6" aria-labelledby="public-directory-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">First-party public data · actual app</p>
          <h2 id="public-directory-title" className="mt-2 font-display text-3xl">Company directory</h2>
          <p className="mt-1 text-sm text-muted-foreground">Browse {publicCompanyDirectorySize} featured companies. The agent and this directory call the same local search.</p></div>
          <label className="flex items-center gap-2 rounded-lg border border-border/60 bg-glass-strong px-3 py-2"><Search className="size-4 text-muted-foreground" /><input aria-label="Search public company directory" className="min-w-0 bg-transparent text-sm outline-none" value={query} maxLength={80} placeholder="Company name or domain" onChange={(event) => setQuery(event.target.value)} /></label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-public-directory>
          {companies.companies.map((company) => <Link key={company.path} {...companyLink(company.name, company.domain)} className="group flex items-center gap-3 rounded-lg glass-strong p-3 transition hover:-translate-y-0.5 hover:bg-background">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted"><Building2 className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{company.name}</span><span className="block truncate text-xs text-muted-foreground">{company.domain}</span></span>
            <ArrowUpRight className="size-4 text-muted-foreground" />
          </Link>)}
        </div>
        {!companies.companies.length && <p className="mt-4 text-sm text-muted-foreground">No catalog matches. Try another company name.</p>}
        <p className="mt-3 text-xs text-muted-foreground">These are real company directory entries, not verified open jobs. {challengeStage?"Open the directory entry for the official website or use public job-agent search.":"Visit a company to research its roles separately, then use the existing Save role control if you choose."}</p>
      </section>

      <details className="rounded-2xl border border-dashed border-border bg-background/70 p-5 sm:p-6" id="fictional-workspace" aria-labelledby="demo-title"><summary className="cursor-pointer font-medium">Optional protocol laboratory: fictional review (not a real application)</summary>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Fictional demo · this tab only</p>
        <h2 id="demo-title" className="mt-2 font-display text-3xl">Practice application review</h2>
        <p className="mt-1 text-sm text-muted-foreground">This is not your private Saved roles. The agent and the buttons use exactly the same demo shortlist and versioned receipt state.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {fixtures.map((role) => <div key={role.id} className="rounded-lg glass p-3">
            <p className="text-xs text-muted-foreground">{role.id} · Fictional · {role.region}</p>
            <h3 className="my-1 text-sm font-semibold">{role.title}</h3><p className="text-xs text-muted-foreground">{role.company}</p>
            <Button className="mt-3 flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-xs font-medium disabled:opacity-50" disabled={!demo || demo.savedRoles.some((saved) => saved.id === role.id)} onClick={() => demoApi.current?.saveDemoRole(role.id)}><BookmarkPlus className="size-3" /> {demo?.savedRoles.some((saved) => saved.id === role.id) ? "Shortlisted (demo)" : "Shortlist demo"}</Button>
          </div>)}
        </div>
        <div className="mt-4 rounded-lg border border-border/60 bg-glass-strong p-4" data-demo-workspace>
          <h3 className="font-semibold">Demo shortlist {demo ? `· v${demo.workspaceVersion}` : ""}</h3>
          {!demo?.savedRoles.length ? <p className="mt-1 text-sm text-muted-foreground">No fictional roles saved in this tab.</p> :
            <div className="mt-2 space-y-2">{demo.savedRoles.map((role) => <div key={role.id} className="flex items-center justify-between gap-2 text-sm"><span>{role.id} | {role.title}</span><Button aria-label={`Remove fictional ${role.id}`} onClick={() => demoApi.current?.removeDemoRole(role.id)}><Trash2 className="size-4" /></Button></div>)}</div>}
          <div data-demo-receipt aria-live="polite" className="mt-3 border-t border-border/60 pt-3 text-xs text-muted-foreground">
            {demo?.intent ? <><p className="font-semibold text-foreground">Fictional intent saved locally: {demo.intent.id} · {demo.intent.availability}</p><p className="mt-1 break-all font-mono">Local demo receipt: {demo.intent.receiptId}</p><p>Source: {demo.intent.source} · reviewed v{demo.intent.reviewedWorkspaceVersion} → saved v{demo.intent.committedWorkspaceVersion}</p></> : "No fictional intent recorded. Ask the agent to review one of your shortlisted demo roles."}
          </div>
        </div>
      </details>

      <section id="assistant" className="assistant scroll-mt-24 rounded-2xl glass p-4 sm:p-6" aria-labelledby="assistant-title">
        <h2 id="assistant-title" className="font-display text-3xl">Browser agent laboratory (BYOK)</h2>{challengeStage&&<div className="relay-byok-guide mt-4 grid gap-3 sm:grid-cols-3"><article className="rounded-xl border p-4"><strong>Public search</strong><p className="mt-1 text-sm text-muted-foreground">The job-agent form above uses real public A2A endpoints. It needs no LLM key.</p></article><article className="rounded-xl border p-4"><strong>Bring your own key</strong><p className="mt-1 text-sm text-muted-foreground">To reason in chat, open AI model settings. Nebius Token Factory supports your own key and credits; Otari/OpenRouter are also available. A local router works only while it is running and accessible to your browser. Public job search needs no key.</p></article><article className="rounded-xl border p-4"><strong>What the assistant knows</strong><p className="mt-1 text-sm text-muted-foreground">It does not read your local career goal or resume. Share only non-sensitive role preferences yourself if you want tailored reasoning. Public peer queries still need consent.</p></article></div>}
        <p className="mt-2 text-sm text-muted-foreground">Ask to find real GrindUp roles, select one to open its private application form, find a public company, or explicitly request a fictional laboratory exercise. An external TNJobs search requires consent; it is read-only. The assistant cannot submit an application; the private signed-in form requires explicit review.</p>
        <p id="assistant-status" role="status" className="mt-2 text-xs font-medium text-muted-foreground">{status === "ready" ? "Agent runtime ready. Model configuration and actual replies appear below." : status === "error" ? "Assistant could not start. The public directory still works; refresh to retry." : "Loading the browser runtime..."}</p>
        <div id="career-activity" ref={activityRoot} className="activity-shell">
          <div className="activity-heading"><div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Evidence, not inference</p><h3>Agent activity</h3><p>See the actual provider response, consent, peer dispatch and grounded receipt.</p></div><Button data-activity-settings className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">AI model settings</Button></div>
          <div className="activity-grid"><article className="activity-card" data-activity-byok aria-label="BYOK connection status" /><article className="activity-card"><span className="activity-kicker">This turn · observed events</span><div className="activity-counters" data-activity-totals /><div className="activity-peers" data-activity-peer aria-live="polite"><small>No external peer dispatched yet.</small></div><small>Peer code executes in the browser after consent. A reply alone is not a grounded website receipt.</small></article></div>
          <details className="activity-timeline" open><summary>Execution timeline <span>Actual events only · newest first</span></summary><ol data-activity-log aria-label="Agent execution timeline" aria-live="polite" /></details>
          <p className="activity-footnote">Cognizant nsDeploy runtime. Live A2A search above uses a separate public read-only adapter; this assistant is the browser runtime and optional protocol laboratory.</p>
        </div>
        {applicationRole&&<GrindUpApplicationForm key={applicationRole.id+":"+applicationRole.version} role={applicationRole} userId={userId} authReady={authReady} onClose={()=>setApplicationRole(null)} />}
        <div id="agent-app" ref={appRoot}><div data-ns-slot="header" /><div className="assistant-panels"><div data-ns-slot="chat" /><div data-ns-slot="agents" /></div><div data-ns-slot="settings" /></div>
      </section>
    </div>
  </Shell>;
}
