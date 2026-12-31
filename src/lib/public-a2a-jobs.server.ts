import { z } from "zod";

const REGISTRY = { card: "https://a2acards.com/.well-known/agent-card.json", endpoint: "https://a2acards.com/a2a/v1", skill: "discover-agent-cards" };
const APPROVED = [{ card: "https://api.farro.im/.well-known/agent-card.json", endpoint: "https://api.farro.im/a2a", skill: "search_jobs" }];
const object = z.record(z.string(), z.unknown());
const cardSchema = z.object({ name:z.string(), description:z.string(), supportedInterfaces:z.array(z.object({url:z.string(),protocolBinding:z.string(),protocolVersion:z.string()})), skills:z.array(z.object({id:z.string(),name:z.string(),description:z.string()})), securitySchemes:z.unknown().optional(),securityRequirements:z.unknown().optional() });
export const jobSearchInput = z.string().trim().min(2).max(80).regex(/^[\p{L}\p{N} .+#&(),/-]+$/u).refine(s=>!/(https?:|www\.|\d{7,}|\b(?:email|phone|password|resume|résumé|cv|address)\b)/i.test(s),"Use job keywords only, not personal details.");
type Endpoint = typeof REGISTRY;
const phases=["registry-card","registry-discovery","farro-card","farro-search","aback-card","aback-search","aback-detail"] as const;
type Phase=typeof phases[number];
export class PublicAgentLookupError extends Error {
 constructor(readonly phase:Phase,readonly kind:"http"|"timeout"|"network"|"invalid-response"|"no-compatible-peer",readonly upstreamStatus?:number){super("Public agent lookup failed");}
}
async function stage<T>(phase:Phase, work:()=>Promise<T>){
 try{return await work();}catch(e){
  if(e instanceof PublicAgentLookupError)throw e;
  const status=e instanceof Error?e.message.match(/^Upstream HTTP (\d{3})$/)?.[1]:undefined;
  const kind=status?"http":e instanceof Error&&["TimeoutError","AbortError"].includes(e.name)?"timeout":e instanceof TypeError?"network":"invalid-response";
  throw new PublicAgentLookupError(phase,kind,status?Number(status):undefined);
 }
}
function safeFailure(e:PublicAgentLookupError){return {phase:e.phase,kind:e.kind,...(e.upstreamStatus?{upstreamStatus:e.upstreamStatus}:{})};}

type Receipt = { target:string; operation:string; httpStatus:number; elapsedMs:number; messageId?:string|undefined; responseId?:string|undefined };
function clip(s:string,n=400){return s.slice(0,n);}
function publicLink(value:unknown){if(typeof value!=="string"||value.length>2048)return null;try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.port||/^(localhost|\d|\[)/i.test(u.hostname))return null;return u.href;}catch{return null;}}
async function boundedJson(url:string,init:RequestInit={},timeoutMs=18000){
 const start=Date.now();
 const response=await fetch(url,{...init,redirect:"error",credentials:"omit",signal:AbortSignal.timeout(timeoutMs),headers:{"Accept":"application/json",...init.headers}});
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
export async function searchPublicA2AJobs(raw:unknown,provider:"farro"|"aback"="farro"){
 if(provider==="aback")return searchAbackJobs(raw);
 const query=jobSearchInput.parse(raw);
 let receipts:Receipt[]=[], discoveredTotal:number|null=null;
 let discoveredPage:{name:string;reviewed:boolean}[]=[];
 let discoveryMode:"live-registry"|"reviewed-peer-fallback"="live-registry";
 let registryFailure:ReturnType<typeof safeFailure>|undefined;
 let target:Endpoint|undefined;
 try{
  const registryCard=await stage("registry-card",()=>card(REGISTRY));receipts.push(registryCard.receipt);
  const discovery=await stage("registry-discovery",()=>send(REGISTRY,{skill:REGISTRY.skill,query:"jobs",binding:"JSONRPC",v1Valid:true,reachable:true,limit:20}));receipts.push(discovery.receipt);
  const matches=await stage("registry-discovery",async()=>z.array(z.object({name:z.string(),cardUrl:z.string(),reachable:z.boolean(),v1Valid:z.boolean()})).parse(discovery.data["results"]));
  const supported=APPROVED.filter(a=>matches.some(m=>m.cardUrl===a.card&&m.reachable&&m.v1Valid));
  discoveredTotal=typeof discovery.data["total"]==="number"?discovery.data["total"]:matches.length;
  discoveredPage=matches.map(m=>({name:clip(m.name,120),reviewed:supported.some(a=>a.card===m.cardUrl)}));
  if(!supported.length)throw new PublicAgentLookupError("registry-discovery","no-compatible-peer");
  target=supported[0];
 }catch(e){
  // A successful directory response explicitly excluding our vetted peer is
  // not an outage; never bypass that negative discovery decision.
  if(!(e instanceof PublicAgentLookupError)||e.kind==="no-compatible-peer")throw e;
  discoveryMode="reviewed-peer-fallback";registryFailure=safeFailure(e);
  console.warn("Public A2A registry unavailable",registryFailure);
  target=APPROVED[0];
 }
 if(!target)throw new PublicAgentLookupError("registry-discovery","no-compatible-peer");
 const peer=target;
 const selected=await stage("farro-card",()=>card(peer));receipts.push(selected.receipt);
 const result=await stage("farro-search",()=>send(peer,{skill:peer.skill,arguments:{q:query,limit:10}}));receipts.push(result.receipt);
 const jobs=await stage("farro-search",async()=>z.array(z.object({title:z.string(),company:z.string(),location:z.string().nullable().optional(),posted_at:z.string().nullable().optional(),description:z.string().nullable().optional(),excerpt:z.string().nullable().optional(),apply_url:z.unknown()})).parse(result.data["jobs"]).flatMap(j=>{
  const applyUrl=publicLink(j.apply_url);return applyUrl?[{title:clip(j.title,200),company:clip(j.company,120),location:clip(j.location??"",160),postedAt:clip(j.posted_at??"",80),applyUrl,description:clip((j.description??j.excerpt??"").replace(/<[^>]*>/g," "),2000)}]:[];
 }).slice(0,10));
 return {query,discoveryMode,registryFailure,discoveredTotal,discoveredPage,selected:{...selected},jobs,returnedCount:Array.isArray(result.data["jobs"])?result.data["jobs"].length:jobs.length,receipts,fetchedAt:new Date().toISOString(),applicationMode:"employer-link-only" as const,linkKind:"employer" as const};
}


// Independently selected, publicly documented A2A 0.3 read adapter.
// Never called automatically after Farro denial, and no account/OAuth flow.
const ABACK_CARD="https://abackjobs.com/.well-known/agent-card.json";
const ABACK_ENDPOINT="https://abackjobs.com/a2a";
async function searchAbackJobs(raw:unknown){
 const query=jobSearchInput.parse(raw);
 const c=await stage("aback-card",async()=>{
  const receipt=await boundedJson(ABACK_CARD,{},8000);
  const value=z.object({protocolVersion:z.literal("0.3.0"),url:z.literal(ABACK_ENDPOINT),name:z.literal("Aback Jobs"),description:z.string(),supportedInterfaces:z.array(z.object({url:z.string(),protocolBinding:z.string(),protocolVersion:z.string()})),skills:z.array(z.object({id:z.string(),name:z.string(),description:z.string()})),security:z.array(z.record(z.string(),z.unknown())).optional()}).parse(receipt.value);
  if(!value.supportedInterfaces.some(i=>i.url===ABACK_ENDPOINT&&i.protocolBinding==="JSONRPC"&&i.protocolVersion==="0.3.0")||!value.security?.some(x=>Object.keys(x).length===0))throw Error("Expected explicitly unauthenticated Aback interface");
  const skill=value.skills.find(s=>s.id==="search_jobs");if(!skill)throw Error("Expected public read capability");
  return {name:value.name,description:clip(value.description,600),skill:{id:skill.id,name:clip(skill.name,100),description:clip(skill.description,600)},card:ABACK_CARD,endpoint:ABACK_ENDPOINT,protocol:"A2A 0.3 JSONRPC",receipt:{target:ABACK_CARD,operation:"Read agent card",httpStatus:receipt.httpStatus,elapsedMs:receipt.elapsedMs} as Receipt};
 });
 const id=crypto.randomUUID(),messageId=crypto.randomUUID();
 const result=await stage("aback-search",async()=>{
  // The card documents free text search; make only one read request, no login.
  const r=await boundedJson(ABACK_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id,method:"message/send",params:{message:{kind:"message",messageId,role:"user",parts:[{kind:"text",text:"Search open jobs and internships: "+query}]}}})},25000);
  const msg=z.object({jsonrpc:z.literal("2.0"),id:z.literal(id),result:z.object({kind:z.literal("message"),role:z.literal("agent"),messageId:z.string(),metadata:z.object({skill:z.literal("search_jobs"),protocolVersion:z.literal("0.3.0")}),parts:z.array(z.object({kind:z.string(),data:z.unknown().optional()}))})}).parse(r.value).result;
  const data=z.object({jobs:z.array(z.object({id:z.string().optional(),title:z.string(),company:z.string(),location:z.string().nullable(),posted_at:z.string().nullable(),description:z.string().nullable().optional(),excerpt:z.string().nullable().optional(),url:z.string()})).max(20)}).parse(msg.parts.find(x=>x.kind==="data")?.data);
  const jobs=data.jobs.flatMap(j=>{const u=publicLink(j.url);if(!u||new URL(u).origin!=="https://abackjobs.com"||!new URL(u).pathname.startsWith("/jobs/"))return [];return [{title:clip(j.title,200),company:clip(j.company,120),location:clip(j.location??"",160),postedAt:clip(j.posted_at??"",80),applyUrl:u,description:clip((j.description??j.excerpt??"").replace(/<[^>]*>/g," "),2000),sourceId:j.id&&/^[a-z0-9]{1,32}$/i.test(j.id)?j.id:undefined}]}).slice(0,20);
  return {jobs,returnedCount:data.jobs.length,receipt:{target:ABACK_ENDPOINT,operation:"search_jobs",httpStatus:r.httpStatus,elapsedMs:r.elapsedMs,messageId,responseId:msg.messageId} as Receipt};
 });
 return {query,discoveryMode:"direct-user-selected" as const,registryFailure:undefined,discoveredTotal:null,discoveredPage:[] as {name:string;reviewed:boolean}[],selected:c,jobs:result.jobs,returnedCount:result.returnedCount,receipts:[c.receipt,result.receipt],fetchedAt:new Date().toISOString(),applicationMode:"source-page-only" as const,linkKind:"provider" as const};
}

// Documented public provider REST detail read, explicitly separate from A2A.
// One fixed origin and public ID; no personal data, OAuth, or application action.
export function readAbackJobDetails(id:string){
 return stage("aback-detail",async()=>{
  if(!/^[a-z0-9]{1,32}$/i.test(id))throw Error("Invalid public listing ID");
  const target="https://abackjobs.com/api/v1/jobs/"+encodeURIComponent(id);
  const r=await boundedJson(target,{},12000);
  const d=z.object({id:z.literal(id),title:z.string(),company:z.string(),url:z.string(),level:z.string().nullable().optional(),experience_years:z.unknown().optional(),skills:z.array(z.string()).max(100).optional(),description:z.string().nullable().optional(),status:z.string().optional()}).parse(r.value);
  const source=publicLink(d.url);if(!source||new URL(source).origin!=="https://abackjobs.com"||!new URL(source).pathname.startsWith("/jobs/"))throw Error("Invalid source URL");
  const experience=typeof d.experience_years==="string"?clip(d.experience_years,120):typeof d.experience_years==="number"&&Number.isFinite(d.experience_years)?String(d.experience_years):null;
  return {id,title:clip(d.title,200),company:clip(d.company,120),source,level:clip(d.level??"",100),experience,skills:(d.skills??[]).slice(0,30).map(x=>clip(x,100)),description:clip(d.description??"",6000),status:clip(d.status??"",80),receipt:{operation:"Public provider detail (REST)",target,httpStatus:r.httpStatus,elapsedMs:r.elapsedMs},fetchedAt:new Date().toISOString()};
 });
}
