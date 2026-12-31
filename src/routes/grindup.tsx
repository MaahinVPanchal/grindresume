import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { supabase } from "@/integrations/supabase/client";
import { publicRole, type PublicRole } from "@/lib/grindup";
import { a2a } from "@/lib/grindup-client";
import { GrindUpApplicationForm } from "@/components/GrindUpApplicationForm";
import type { Database } from "@/integrations/supabase/types";
import { pageHead } from "@/lib/seo";
import { z } from "zod";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

export const Route=createFileRoute("/grindup")({head:()=>pageHead({title:"GrindUp · Employer applications",description:"Opt-in employer roles and reviewed applications.",path:"/grindup"}),component:GrindUpPage});
type EmployerRole=Database["public"]["Tables"]["grindup_roles"]["Row"];
type Application=Database["public"]["Tables"]["grindup_applications"]["Row"];


const emptyRole={company:"",title:"",location:"",description:"",require_availability:true,require_statement:true};
const inputClass="w-full rounded-lg border border-border/60 bg-glass-strong p-2 text-sm";
const btn="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50";
function GrindUpPage(){
 const [authReady,setAuthReady]=useState(false),[user,setUser]=useState<string|null>(null),[tab,setTab]=useState<"jobs"|"employer"|"applications">("jobs");
 const [query,setQuery]=useState(""),[roles,setRoles]=useState<PublicRole[]|null>(null),[owned,setOwned]=useState<EmployerRole[]>([]),[applications,setApplications]=useState<Application[]>([]);
 const [draft,setDraft]=useState(emptyRole),[selected,setSelected]=useState<PublicRole|null>(null);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 useEffect(()=>{let active=true;void supabase.auth.getSession().then(({data})=>{if(active){setUser(data.session?.user.id??null);setAuthReady(true);}});const {data}=supabase.auth.onAuthStateChange((_event,session)=>{if(active){setAuthReady(true);setUser(session?.user.id??null);setSelected(null);setApplications([]);setOwned([]);}});return()=>{active=false;data.subscription.unsubscribe();};},[]);
 async function work(fn:()=>Promise<void>){setBusy(true);setNotice("");try{await fn();}catch(e){setNotice(e instanceof Error?e.message:"Request unavailable.");}finally{setBusy(false);}}
 async function loadPrivate(next:"employer"|"applications"){
  if(!user)throw Error("Sign in to access your private workspace.");
  if(next==="employer"){
   const r=await supabase.from("grindup_roles").select("*").order("created_at",{ascending:false});if(r.error)throw Error("Employer roles unavailable; database migration may not be active.");setOwned(r.data);
  }
  const r=await supabase.from("grindup_applications").select("*").eq(next==="employer"?"employer_id":"applicant_id",user).order("created_at",{ascending:false});if(r.error)throw Error("Application inbox unavailable.");setApplications(r.data);
 }
 const changeTab=(next:typeof tab)=>{setTab(next);setNotice("");setSelected(null);if(next!=="jobs"&&user)void work(()=>loadPrivate(next));};
 return <Shell><div className="space-y-6 py-8"><header><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">First-party employer applications · A2A 1.0</p><h1 className="mt-2 font-display text-5xl">GrindUp</h1><p className="mt-3 max-w-3xl text-muted-foreground">A direct application path when an employer chooses to publish its own roles. Get the application schema, review your exact information, and submit to that employer's GrindUp inbox with a persistent receipt.</p><p className="mt-3 text-xs"><ShieldCheck className="inline size-4"/> Employer accounts are self-identified, not verified company representatives. Never include confidential documents or sensitive personal details beyond the listed application fields. No third-party job-board submission.</p><a className="mt-2 inline-block text-xs underline" href="/.well-known/agent-card.json">Published A2A Agent Card <ArrowUpRight className="inline size-3"/></a></header>
 <p data-grindup-auth-ready={authReady} className="text-xs text-muted-foreground">{authReady?(user?"Signed in · private employer/applicant workspace available":"Guest · sign in for private actions"):"Checking account session…"}</p><div className="flex flex-wrap gap-2">{([["jobs","Find opted-in roles"],["employer","Employer dashboard"],["applications","My applications"]] as const).map(([value,label])=><button key={value} className={tab===value?btn:"rounded-lg glass px-4 py-2 text-sm"} onClick={()=>changeTab(value)} disabled={busy||!authReady}>{label}</button>)}</div>
 {notice&&<p role="status" className="rounded-lg border bg-background/70 p-3 text-sm">{notice}</p>}
 {tab==="jobs"&&<section className="glass rounded-2xl p-5"><h2 className="font-display text-3xl">Employer-published roles</h2><p className="text-xs text-muted-foreground">Search only the real roles that participating accounts published. There are no default fictional listings.</p>
 <form className="my-4 flex gap-2" onSubmit={e=>{e.preventDefault();void work(async()=>{const r=z.object({roles:z.array(publicRole)}).parse(await a2a("search_roles",{q:query}));setRoles(r.roles);});}}><input aria-label="GrindUp role keywords" className={inputClass} placeholder="Search or leave blank to browse all" value={query} maxLength={80} onChange={e=>setQuery(e.target.value)}/><button className={btn} disabled={busy}>Search via A2A</button></form>
 {roles?.length===0&&<p>No published roles returned.</p>}{roles?.map(role=><article key={role.id} className="my-3 rounded-lg border p-4"><h3 className="font-semibold">{role.title}</h3><p className="text-sm">{role.company} · {role.location}</p><p className="my-2 whitespace-pre-wrap text-sm">{role.description}</p><p className="mb-2 text-xs text-muted-foreground">Self-identified employer · not independently verified</p><button className={btn} disabled={busy} onClick={()=>void work(async()=>{setSelected(publicRole.parse(await a2a("get_application_schema",{role_id:role.id})));})}>Read application schema</button></article>)}
 {selected&&<GrindUpApplicationForm key={selected.id+":"+selected.version} role={selected} userId={user} authReady={authReady} />}
 </section>}
 {tab==="employer"&&<section className="rounded-2xl glass p-5"><h2 className="font-display text-3xl">Employer dashboard</h2>{!user?<Link to="/resume" className="underline">Sign in to publish your own roles</Link>:<><p className="mt-2 text-sm">Publish only roles you are authorized to recruit for. Your account receives applications and no unrelated user may read the inbox.</p><form className="my-4 space-y-3" onSubmit={e=>{e.preventDefault();void work(async()=>{const r=await supabase.from("grindup_roles").insert({...draft});if(r.error)throw Error("Role could not publish. Migration or authorization may be unavailable.");setDraft(emptyRole);await loadPrivate("employer");setNotice("Role published.");});}}>
 {(["company","title","location","description"] as const).map(k=><label className="block text-sm" key={k}>{k}{k==="description"?<textarea required maxLength={3000} className={inputClass} value={draft[k]} onChange={e=>setDraft(old=>({...old,[k]:e.target.value}))}/>:<input required maxLength={k==="company"?120:160} className={inputClass} value={draft[k]} onChange={e=>setDraft(old=>({...old,[k]:e.target.value}))}/>}</label>)}
 <label className="block text-sm"><input type="checkbox" checked={draft.require_availability} onChange={e=>setDraft(old=>({...old,require_availability:e.target.checked}))}/> Require availability</label><label className="block text-sm"><input type="checkbox" checked={draft.require_statement} onChange={e=>setDraft(old=>({...old,require_statement:e.target.checked}))}/> Require application statement</label><button disabled={busy} className={btn}>Publish role to GrindUp</button></form>
 {owned.map(r=><div className="border-t py-3 text-sm" key={r.id}>{r.title} · {r.open?"Open":"Closed"} {r.open&&<button className="ml-3 underline" disabled={busy} onClick={()=>void work(async()=>{const res=await supabase.rpc("grindup_close",{p_role:r.id});if(res.error||!res.data)throw Error("Could not close role.");await loadPrivate("employer");})}>Close role</button>}</div>)}
 <h3 className="mt-4 font-semibold">Received applications</h3>{applications.map(a=><article className="mt-3 rounded-lg border p-3" key={a.id}><p>{a.role_title} · {a.created_at}</p><p className="font-mono break-all text-xs">{a.id}</p><pre className="whitespace-pre-wrap break-words text-sm">{JSON.stringify(a.answers,null,2)}</pre></article>)}</>}</section>}
 {tab==="applications"&&<section className="rounded-2xl glass p-5"><h2 className="font-display text-3xl">My received confirmations</h2>{!user?<Link to="/resume" className="underline">Sign in to view your applications</Link>:applications.map(a=><article className="mt-3 rounded-lg border p-3" key={a.id}><p>{a.role_title} at {a.company}</p><p className="font-mono break-all text-xs">Receipt {a.id}</p><p className="text-xs">Received · {a.created_at}</p></article>)}</section>}
 </div></Shell>;
}
