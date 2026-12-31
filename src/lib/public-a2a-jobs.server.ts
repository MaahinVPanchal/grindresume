import { z } from "zod";

const REGISTRY = { card: "https://a2acards.com/.well-known/agent-card.json", endpoint: "https://a2acards.com/a2a/v1", skill: "discover-agent-cards" };
const APPROVED = [{ card: "https://api.farro.im/.well-known/agent-card.json", endpoint: "https://api.farro.im/a2a", skill: "search_jobs" }];
const object = z.record(z.string(), z.unknown());
const cardSchema = z.object({ name:z.string(), description:z.string(), supportedInterfaces:z.array(z.object({url:z.string(),protocolBinding:z.string(),protocolVersion:z.string()})), skills:z.array(z.object({id:z.string(),name:z.string(),description:z.string()})), securitySchemes:z.unknown().optional(),securityRequirements:z.unknown().optional() });
export const jobSearchInput = z.string().trim().min(2).max(80).regex(/^[\p{L}\p{N} .+#&(),/-]+$/u).refine(s=>!/(https?:|www\.|\d{7,}|\b(?:email|phone|password|resume|résumé|cv|address)\b)/i.test(s),"Use job keywords only, not personal details.");
type Endpoint = typeof REGISTRY;
type Receipt = { target:string; operation:string; httpStatus:number; elapsedMs:number; messageId?:string|undefined; responseId?:string|undefined };
function clip(s:string,n=400){return s.slice(0,n);}
function publicLink(value:unknown){if(typeof value!=="string"||value.length>2048)return null;try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.port||/^(localhost|\d|\[)/i.test(u.hostname))return null;return u.href;}catch{return null;}}
async function boundedJson(url:string,init:RequestInit={}){
 const start=Date.now();
 const response=await fetch(url,{...init,redirect:"error",credentials:"omit",signal:AbortSignal.timeout(18000),headers:{"Accept":"application/json",...init.headers}});
 if(!response.ok)throw Error("Upstream HTTP "+response.status);
 const reader=response.body?.getReader();if(!reader)throw Error("Empty upstream response");
 const decoder=new TextDecoder();let body="",size=0;
 try{while(true){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>1024*1024)throw Error("Upstream response too large");body+=decoder.decode(r.value,{stream:true});}body+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
 return { value:JSON.parse(body) as unknown, httpStatus:response.status, elapsedMs:Date.now()-start };
}
async function card(target:Endpoint){
 const r=await boundedJson(target.card);
 const c=cardSchema.parse(r.value);
 const iface=c.supportedInterfaces.find(i=>i.protocolBinding==="JSONRPC"&&i.protocolVersion==="1.0"&&i.url===target.endpoint);
 const skill=c.skills.find(s=>s.id===target.skill);
 if(!iface||!skill||c.securitySchemes||c.securityRequirements)throw Error("Public read-only agent card no longer matches the approved interface.");
 return {name:clip(c.name,120),description:clip(c.description,600),skill:{id:skill.id,name:clip(skill.name,100),description:clip(skill.description,600)},card:target.card,endpoint:target.endpoint,protocol:"A2A 1.0 JSONRPC",receipt:{target:target.card,operation:"Read agent card",httpStatus:r.httpStatus,elapsedMs:r.elapsedMs} as Receipt};
}
async function send(target:Endpoint, data:Record<string,unknown>){
 const id=crypto.randomUUID(),messageId=crypto.randomUUID();
 const r=await boundedJson(target.endpoint,{method:"POST",headers:{"Content-Type":"application/json","A2A-Version":"1.0"},body:JSON.stringify({jsonrpc:"2.0",id,method:"SendMessage",params:{message:{messageId,role:"ROLE_USER",parts:[{data,mediaType:"application/json"}]}}})});
 const response=z.object({jsonrpc:z.literal("2.0"),id:z.string(),result:z.object({message:z.object({role:z.literal("ROLE_AGENT"),messageId:z.string().optional(),parts:z.array(z.object({mediaType:z.string().optional(),data:z.unknown().optional()}))})})}).parse(r.value);
 if(response.id!==id)throw Error("A2A response ID mismatch");
 const part=response.result.message.parts.find(p=>p.mediaType==="application/json"&&p.data);
 if(!part)throw Error("A2A did not return structured data");
 return {data:object.parse(part.data),receipt:{target:target.endpoint,operation:target.skill,httpStatus:r.httpStatus,elapsedMs:r.elapsedMs,messageId,responseId:response.result.message.messageId} as Receipt};
}
export async function searchPublicA2AJobs(raw:unknown){
 const query=jobSearchInput.parse(raw);
 const registryCard=await card(REGISTRY);
 const discovery=await send(REGISTRY,{skill:REGISTRY.skill,query:"jobs",binding:"JSONRPC",v1Valid:true,reachable:true,limit:20});
 const matches=z.array(z.object({name:z.string(),cardUrl:z.string(),reachable:z.boolean(),v1Valid:z.boolean()})).parse(discovery.data["results"]);
 const supported=APPROVED.filter(a=>matches.some(m=>m.cardUrl===a.card&&m.reachable&&m.v1Valid));
 if(!supported.length)throw Error("No reviewed compatible agent was discovered. No unreviewed endpoint contacted.");
 // Selection is based on the live registry match and directly confirmed capability;
 // only reviewed fixed endpoints have executable adapters, never arbitrary URLs.
 const target=supported[0]; if(!target)throw Error("No compatible adapter"); const selected=await card(target);
 const result=await send(target,{skill:target.skill,arguments:{q:query,limit:5}});
 const jobs=z.array(z.object({title:z.string(),company:z.string(),location:z.string().nullable().optional(),posted_at:z.string().nullable().optional(),apply_url:z.unknown()})).parse(result.data["jobs"]).flatMap(j=>{
  const applyUrl=publicLink(j.apply_url);return applyUrl?[{title:clip(j.title,200),company:clip(j.company,120),location:clip(j.location??"",160),postedAt:clip(j.posted_at??"",80),applyUrl}]:[];
 }).slice(0,5);
 return {query,discoveredTotal:typeof discovery.data["total"]==="number"?discovery.data["total"]:matches.length,discoveredPage:matches.map(m=>({name:clip(m.name,120),reviewed:supported.some(a=>a.card===m.cardUrl)})),selected:{...selected},jobs,receipts:[registryCard.receipt,discovery.receipt,selected.receipt,result.receipt],fetchedAt:new Date().toISOString(),applicationMode:"employer-link-only" as const};
}

