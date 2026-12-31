import { z } from "zod";
const keywords=z.string().trim().min(2).max(80).regex(/^[\p{L}\p{N} .+#&(),/-]+$/u).refine(q=>!/(https?:|www\.|\d{7,}|\b(?:email|phone|password|resume|résumé|cv|address)\b)/i.test(q));
const resultSchema=z.object({query:z.string(),discoveryMode:z.enum(["live-registry","reviewed-peer-fallback","direct-user-selected"]),linkKind:z.enum(["employer","provider"]),selected:z.object({name:z.string(),card:z.string(),endpoint:z.string(),protocol:z.string()}),jobs:z.array(z.object({title:z.string(),company:z.string(),location:z.string(),postedAt:z.string(),applyUrl:z.string().url(),description:z.string().optional()})).max(20),receipts:z.array(z.object({operation:z.string(),target:z.string(),httpStatus:z.number(),elapsedMs:z.number(),messageId:z.string().optional(),responseId:z.string().optional()})).max(4),fetchedAt:z.string()});
/** Read-only partner lookup. The visitor must approve the exact public keywords
 * before they leave the site; no applicant profile or model credential is sent.
 */
export const publicJobAgentAction={
 name:"search_public_job_agents",effect:"read",description:"Search current public employer job listings worldwide by short role keywords through live A2ACards discovery and the reviewed Farro Jobs A2A agent, or direct verification of the known Farro card if the registry is unavailable. Real provider-reported roles, exact employer application links, dates, and protocol receipts; no native application write. Aback Jobs is a distinct free A2A 0.3 provider: use only if the visitor expressly selects Aback. Never switch after a Farro denial without a new user choice. Aback returns its own job pages rather than verified employer originals. Visitor must approve sharing job keywords. Do not include personal information. Use this for real current job listings, not fictional sample data.",
 inputSchema:{type:"object",properties:{query:{type:"string",minLength:2,maxLength:80,description:"Short public job keyword phrase only (for example research intern)."},provider:{type:"string",enum:["farro","aback"],description:"Use Farro unless the user explicitly chose Aback; never switch automatically."}},required:["query"],additionalProperties:false},
 execute:async({query,provider="farro"}:{query:string;provider?:"farro"|"aback"})=>{
  try{
   const q=keywords.parse(query);
   if(provider!=="farro"&&provider!=="aback")throw Error("Invalid provider");
   if(!window.confirm("Allow read-only public job agent lookup? Share only these job keywords with "+(provider==="aback"?"Aback Jobs A2A 0.3 (direct card check, source-page links)":"Farro Jobs A2A 1.0 (registry discovery or direct card check if unavailable)")+": "+q+"\nNo account, personal data, model key or application will be shared."))return {ok:false,reason:"Visitor declined external read. No lookup sent.",jobs:[]};
   const r=await fetch("/api/agent-jobs",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:q,provider})});
   if(!r.ok)throw Error("Unavailable");
   const result=resultSchema.parse(await r.json());
   return {ok:true,source:result.selected,discoveryMode:result.discoveryMode,linkKind:result.linkKind,query:result.query,jobs:result.jobs.slice(0,5),retrievedCount:result.jobs.length,receipts:result.receipts,fetchedAt:result.fetchedAt,notice:result.linkKind==="provider"?"Provider-reported listings link to Aback pages, not verified original employer URLs. No application was submitted.":"Provider-reported listings. Verify employer links and eligibility; no application was submitted."};
  }catch{return {ok:false,reason:"Public search unavailable or invalid query. Do not invent jobs.",jobs:[]};}
 }
} as const;
