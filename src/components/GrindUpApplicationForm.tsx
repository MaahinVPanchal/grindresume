import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { applicationAnswers, applicationReceipt, issuedGrant, type PublicRole } from "@/lib/grindup";
import { a2a } from "@/lib/grindup-client";
import type { z } from "zod";
type Answers=z.infer<typeof applicationAnswers>;
const emptyAnswers:Answers={name:"",email:"",availability:"",statement:""};
const inputClass="w-full rounded-lg border border-border/60 bg-glass-strong p-2 text-sm";
const btn="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50";
/** Actual site-owned private form, deliberately outside the LLM conversation.
 * Values, grant and receipt are never exposed through model tools or trace.
 */
export function GrindUpApplicationForm({role,userId,authReady,onClose}:{role:PublicRole;userId:string|null;authReady:boolean;onClose?:()=>void}){
 const [answers,setAnswers]=useState(emptyAnswers),[review,setReview]=useState<{role:PublicRole;answers:Answers;userId:string}|null>(null);
 const [receipt,setReceipt]=useState<z.infer<typeof applicationReceipt>|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 useEffect(()=>{setAnswers(emptyAnswers);setReview(null);setReceipt(null);setNotice("");},[role.id,role.version,userId]);
 async function confirm(){
  if(!review||!userId||userId!==review.userId||busy)return;
  setBusy(true);setNotice("");
  try{
   const {data}=await supabase.auth.getSession();
   if(data.session?.user.id!==review.userId)throw Error("Your signed-in session changed. Review the application again.");
   const {role:reviewed,answers:payload}=review;
   if(reviewed.id!==role.id||reviewed.version!==role.version)throw Error("Role changed. Reopen the application schema.");
   const r=await supabase.rpc("grindup_issue_grant",{p_role:reviewed.id,p_version:reviewed.version,p_answers:payload,p_confirmed:true});
   if(r.error)throw Error("Could not issue reviewed grant. Role changed, application exists, or authorization is unavailable.");
   const grant=issuedGrant.parse(r.data);if(grant.role_id!==reviewed.id)throw Error("Review mismatch.");
   const saved=applicationReceipt.parse(await a2a("submit_application",{},grant.grant));if(saved.role_id!==reviewed.id)throw Error("Receipt mismatch.");
   setReceipt(saved);setReview(null);setAnswers(emptyAnswers);
  }catch(e){setNotice(e instanceof Error?e.message:"Submission could not be confirmed. Check My applications before retrying.");}finally{setBusy(false);}
 }
 return <section data-grindup-private-form className="mt-6 rounded-xl border border-border bg-background/90 p-4">
  <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-medium uppercase text-muted-foreground">Private first-party application form · not chat</p><h3 className="mt-1 font-semibold">Apply to {role.title} at {role.company}</h3><p className="text-xs text-muted-foreground">Destination: account which published this role; version {role.version}. {role.employer_reviewed?"Operator-reviewed employer account, not a platform endorsement.":"Account not independently verified."} Your answers and grant never enter agent chat.</p></div>{onClose&&<button disabled={busy} onClick={onClose} className="text-xs underline">Close form</button>}</div>
  {notice&&<p className="mt-2 text-sm text-destructive" role="alert">{notice}</p>}
  {!authReady?<p className="mt-2 text-sm">Checking account session.</p>:!userId?<Link to="/resume" className="mt-3 inline-block underline">Sign in before reviewing an application</Link>:!review&&!receipt?<form className="mt-3 space-y-3" onSubmit={e=>{e.preventDefault();const parsed=applicationAnswers.safeParse(answers);if(!parsed.success||role.require_availability&&!parsed.data.availability||role.require_statement&&!parsed.data.statement){setNotice("Enter valid name, email and required fields.");return;}setReview({role,answers:parsed.data,userId});setNotice("");}}>
  {(["name","email","availability","statement"] as const).map(k=><label key={k} className="block text-sm">{k==="statement"?"Short application statement":k}<span className="text-xs text-muted-foreground">{(k==="availability"&&!role.require_availability)||(k==="statement"&&!role.require_statement)?" (optional)":""}</span>{k==="statement"?<textarea className={inputClass} required={role.require_statement} maxLength={1500} value={answers[k]} onChange={e=>setAnswers(old=>({...old,[k]:e.target.value}))}/>:<input className={inputClass} type={k==="email"?"email":"text"} required={k!=="availability"||role.require_availability} maxLength={k==="email"?254:120} value={answers[k]} onChange={e=>setAnswers(old=>({...old,[k]:e.target.value}))}/>}</label>)}
  <button className={btn}>Review exact application</button></form>:review&&!receipt?<div className="mt-3 space-y-3 rounded-lg border p-3"><h4 className="font-semibold">Confirm data sent to {review.role.company}</h4><p className="text-sm">Role: {review.role.title} · v{review.role.version}. This creates a persistent application in the employer account's inbox.</p><dl className="space-y-1 text-sm">{Object.entries(review.answers).map(([k,v])=><div key={k}><dt className="font-semibold">{k}</dt><dd className="whitespace-pre-wrap break-words">{v||"(blank)"}</dd></div>)}</dl><button className={btn} disabled={busy} onClick={()=>void confirm()}>Confirm and submit via A2A</button><button className="ml-3 underline text-sm" disabled={busy} onClick={()=>setReview(null)}>Edit or cancel</button></div>:receipt?<div className="mt-3 rounded-lg border p-3" data-grindup-receipt><p className="font-semibold">Employer inbox received your application</p><p className="text-sm">{receipt.title} · {receipt.company}</p><p className="break-all font-mono text-xs">Receipt: {receipt.receipt_id}</p><p className="text-xs">{receipt.submitted_at}</p><Link to="/grindup" className="mt-2 inline-block text-sm underline">View My applications</Link></div>:null}
 </section>;
}
