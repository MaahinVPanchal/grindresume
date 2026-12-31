import { useState } from "react";
import { Search, ArrowUpRight, CheckCircle2, Network } from "lucide-react";
import { SaveRole } from "@/components/SaveRole";
import { challengeStage } from "@/lib/challenge-stage";
import { Link } from "@tanstack/react-router";
import type { searchPublicA2AJobs } from "@/lib/public-a2a-jobs.server";
type SearchResult = Awaited<ReturnType<typeof searchPublicA2AJobs>>;

export function LiveAgentJobs(){
 const [query,setQuery]=useState("");
 const [provider,setProvider]=useState<"farro"|"aback">(challengeStage?"aback":"farro");
 const [consent,setConsent]=useState(false);
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState<SearchResult|null>(null);
 const [error,setError]=useState("");
 return <section className={challengeStage?"relay-search rounded-2xl glass p-5 sm:p-6":"rounded-2xl glass p-5 sm:p-6"} aria-labelledby="live-agent-jobs">
   <div className="relay-eyebrow flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><Network className="size-4"/> Live public A2A · No model key needed</div>
   <h2 id="live-agent-jobs" className="scroll-mt-24 mt-2 font-display text-3xl">Find real opportunities</h2>
   <p className="mt-2 text-sm text-muted-foreground">Choose a public job agent, verify its published capability and request live listings. No résumé, account, API key or application is sent. Results are provider-reported; check the employer's original posting.</p>
   {challengeStage&&<ol aria-label="Try the live job agent" className="relay-steps mt-4 grid gap-2 text-sm sm:grid-cols-3"><li className="rounded-lg border p-3"><strong>1. Choose an agent</strong><br/>Start with Aback (free, tested). Farro uses live registry discovery.</li><li className="rounded-lg border p-3"><strong>2. Consent and search</strong><br/>Enter public job keywords, tick the consent box, select Search live agents.</li><li className="rounded-lg border p-3"><strong>3. Inspect results</strong><br/>Read actual response receipts and source links. No job application is submitted.</li></ol>}
   <form className="relay-query mt-5 space-y-3" onSubmit={async event=>{
     event.preventDefault();if(busy||!consent)return;setBusy(true);setResult(null);setError("");
     try{const response=await fetch("/api/agent-jobs",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({query,provider})});const data=await response.json();if(!response.ok)throw Error((data.error||"Search unavailable.")+(data.diagnostic?.phase?" ("+data.diagnostic.phase+": "+data.diagnostic.kind+")":""));setResult(data as SearchResult);}
     catch(e){setError(e instanceof Error?e.message:"Search unavailable.");}finally{setBusy(false);}
   }}>
    <label className="block text-sm font-medium">Job agent <select aria-label="Public job agent" className="ml-2 rounded-lg border border-border/60 bg-background px-3 py-2" value={provider} onChange={e=>{setProvider(e.target.value as "farro"|"aback");setConsent(false);setResult(null);setError("");}} disabled={busy}><option value="farro">Farro Jobs · A2A 1.0</option><option value="aback">Aback Jobs · A2A 0.3</option></select></label>
    <div className="flex flex-wrap gap-2"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border/60 bg-glass-strong px-3 py-2"><Search className="size-4"/><input aria-label="Public job keywords" className="w-full bg-transparent outline-none" placeholder="e.g. research intern" maxLength={80} value={query} onChange={e=>{setQuery(e.target.value);setConsent(false);}} required /></label><button disabled={busy||!consent} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">{busy?"Discovering and searching…":"Search live agents"}</button></div>
    <label className="relay-consent flex items-start gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} />Allow this job-keyword query to be shared with {provider==="farro"?"Farro Jobs, discovered through A2ACards or directly checked if registry is unavailable.":"Aback Jobs, directly checked using its published A2A card. Links open Aback job pages."} Do not enter personal information.</label>
   </form>
   {busy&&<p role="status" className="relay-loading mt-4 text-sm"><span aria-hidden className="relay-loading-dot"/>Checking selected agent card and public search response…</p>}
   {error&&<p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
   {result&&<div className="mt-5 space-y-4" data-live-a2a-result>
     <article className="relay-receipt rounded-xl border border-border/60 bg-background/60 p-4" data-live-a2a-evidence><div className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5 text-emerald-700"/>Actual A2A response received</div>
       <p className="mt-2 text-sm">{result.discoveryMode==="live-registry"?`${result.discoveredTotal} registry matches; ${result.discoveredPage.length} evaluated on this page.`:result.discoveryMode==="direct-user-selected"?"You selected this independent provider directly; its current public card was checked. No registry discovery claimed.":"Registry unavailable; used a previously reviewed peer after checking its current public card. Live registry discovery was not completed."} Selected reviewed adapter: <strong>{result.selected.name}</strong></p>
       <p className="mt-1 text-xs text-muted-foreground">{result.selected.protocol} · {result.selected.skill.name} · read only · {result.fetchedAt}</p>
       <p className="mt-2 text-sm">{result.selected.skill.description}</p><a href={result.selected.card} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs underline">Published agent card <ArrowUpRight className="inline size-3"/></a>
       <ol className="mt-3 space-y-2 border-t pt-3 text-xs">{result.receipts.map((receipt,i)=><li key={i}><strong>HTTP {receipt.httpStatus} · {receipt.operation}</strong> · {receipt.elapsedMs}ms<br/><span className="break-all text-muted-foreground">{receipt.target}</span>{receipt.messageId&&<><br/><span className="break-all text-muted-foreground">Request message {receipt.messageId} · reply {receipt.responseId??"not supplied"}</span></>}</li>)}</ol>
       {result.discoveryMode==="live-registry"&&<details className="mt-3 text-xs"><summary>Registry candidates</summary><ul className="mt-2 space-y-1">{result.discoveredPage.map((candidate,i)=><li key={i}>{candidate.name} — {candidate.reviewed?"reviewed adapter available":"not enabled for execution"}</li>)}</ul></details>}
     </article>
     <div><h3 className="font-display text-2xl">Returned jobs ({result.jobs.length})</h3><p className="text-xs text-muted-foreground">No native A2A application skill was published by this agent. {result.linkKind==="provider"?"Open the Aback source page to review the posting and application options. Original employer link not verified.":"Use the original employer link."}{!challengeStage&&" Save privately if signed in."}</p></div>
     {result.jobs.length===0&&<p className="text-sm">No linkable jobs returned. Try different keywords.</p>}
     <div className="grid gap-3 sm:grid-cols-2">{result.jobs.map((job,i)=><article key={i+job.applyUrl} className="relay-job rounded-xl border border-border/60 p-4"><h4 className="font-semibold">{job.title}</h4><p className="mt-1 text-sm">{job.company} · {job.location||"Location not provided"}</p><p className="text-xs text-muted-foreground">Posted: {job.postedAt||"not provided"}</p><div className="mt-3 flex flex-wrap items-center gap-3 text-xs"><a href={job.applyUrl} target="_blank" rel="noreferrer" className="rounded-md bg-primary px-3 py-2 text-primary-foreground">{result.linkKind==="provider"?"Open Aback job page":"Open employer apply page"} <ArrowUpRight className="inline size-3"/></a>{!challengeStage&&<SaveRole company={job.company} title={job.title} url={job.applyUrl}/> }{!challengeStage&&<Link to="/resume" search={{job:job.applyUrl,target:(job.title+" at "+job.company).slice(0,200)}} className="underline">Prepare application</Link>}</div></article>)}</div>
   </div>}
 </section>;
}
