import { z } from "zod";
const keywords=z.string().trim().min(2).max(80).regex(/^[\p{L}\p{N} .+#&(),/-]+$/u).refine(q=>!/(https?:|www\.|\d{7,}|\b(?:email|phone|password|resume|résumé|cv|address)\b)/i.test(q));
const resultSchema=z.object({query:z.string(),discoveryMode:z.enum(["live-registry","reviewed-peer-fallback"]),selected:z.object({name:z.string(),card:z.string(),endpoint:z.string(),protocol:z.string()}),jobs:z.array(z.object({title:z.string(),company:z.string(),location:z.string(),postedAt:z.string(),applyUrl:z.string().url()})).max(5),receipts:z.array(z.object({operation:z.string(),target:z.string(),httpStatus:z.number(),elapsedMs:z.number(),messageId:z.string().optional(),responseId:z.string().optional()})).max(4),fetchedAt:z.string()});
/** Read-only partner lookup. The visitor must approve the exact public keywords
 * before they leave the site; no applicant profile or model credential is sent.
 */
export const publicJobAgentAction={
 name:"search_public_job_agents",effect:"read",description:"Search current public employer job listings worldwide by short role keywords through live A2ACards discovery and the reviewed Farro Jobs A2A agent, or direct verification of the known Farro card if the registry is unavailable. Real provider-reported roles, exact employer application links, dates, and protocol receipts; no native application write. Visitor must approve sharing job keywords. Do not include personal information. Use this for real current job listings, not fictional sample data.",
 inputSchema:{type:"object",properties:{query:{type:"string",minLength:2,maxLength:80,description:"Short public job keyword phrase only (for example research intern)."}},required:["query"],additionalProperties:false},
 execute:async({query}:{query:string})=>{
  try{
   const q=keywords.parse(query);
   if(!window.confirm("Allow read-only public job agent lookup? Share only these job keywords with reviewed Farro Jobs A2A (registry discovery or direct card check if unavailable): "+q+"\nNo account, personal data, model key or application will be shared."))return {ok:false,reason:"Visitor declined external read. No lookup sent.",jobs:[]};
   const r=await fetch("/api/agent-jobs",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:q})});
   if(!r.ok)throw Error("Unavailable");
   const result=resultSchema.parse(await r.json());
   return {ok:true,source:result.selected,discoveryMode:result.discoveryMode,query:result.query,jobs:result.jobs,receipts:result.receipts,fetchedAt:result.fetchedAt,notice:"Provider-reported listings. Verify employer links and eligibility; no application was submitted."};
  }catch{return {ok:false,reason:"Public search unavailable or invalid query. Do not invent jobs.",jobs:[]};}
 }
} as const;
