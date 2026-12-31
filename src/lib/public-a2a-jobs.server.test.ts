// Mocked protocol responses only. No actual network, credentials or applicant data.
import { afterEach, describe, expect, it, vi } from "vitest";
import { readAbackJobDetails, searchPublicA2AJobs } from "./public-a2a-jobs.server";
const registry="https://a2acards.com";
const farro="https://api.farro.im";
const json=(value:unknown)=>new Response(JSON.stringify(value),{status:200});
function card(base:string,endpoint:string,skill:string){return json({name:base,description:"Public read",supportedInterfaces:[{url:base+endpoint,protocolBinding:"JSONRPC",protocolVersion:"1.0"}],skills:[{id:skill,name:skill,description:"Read only"}]});}
function response(init:RequestInit|undefined,data:unknown){
 const req=JSON.parse(String(init?.body));
 expect(req.method).toBe("SendMessage");
 return json({jsonrpc:"2.0",id:req.id,result:{message:{role:"ROLE_AGENT",messageId:"test-reply",parts:[{mediaType:"application/json",data}]}}});
}
const discovered={name:"Farro",cardUrl:farro+"/.well-known/agent-card.json",reachable:true,v1Valid:true};
function fake(options:{outage?:boolean;missing?:boolean;failPeer?:boolean}={}){
 const fn=vi.fn(async (url:string,init?:RequestInit)=>{
  expect(init?.redirect).toBe("error");
  expect(init?.credentials).toBe("omit");
  if(url===registry+"/.well-known/agent-card.json")return options.outage?new Response("upstream failure",{status:503}):card(registry,"/a2a/v1","discover-agent-cards");
  if(url===registry+"/a2a/v1")return response(init,{total:options.missing?0:1,results:options.missing?[]:[discovered]});
  if(url===farro+"/.well-known/agent-card.json")return options.failPeer?new Response("upstream failure",{status:403}):card(farro,"/a2a","search_jobs");
  if(url===farro+"/a2a")return response(init,{jobs:[{title:"Test role",company:"Test fixture",apply_url:"https://example.com/role"}]});
  throw Error("Unapproved endpoint");
 });
 vi.stubGlobal("fetch",fn);
 return fn;
}
afterEach(()=>vi.unstubAllGlobals());
describe("public job agent discovery",()=>{
 it("records actual registry path and all four receipts",async()=>{const fetch=fake();const r=await searchPublicA2AJobs("research intern");expect(r.discoveryMode).toBe("live-registry");expect(r.receipts).toHaveLength(4);expect(r.jobs).toHaveLength(1);expect(fetch).toHaveBeenCalledTimes(4);});
 it("labels reviewed peer fallback when registry HTTP unavailable",async()=>{const fetch=fake({outage:true});const r=await searchPublicA2AJobs("research intern");expect(r.discoveryMode).toBe("reviewed-peer-fallback");expect(r.registryFailure).toEqual({phase:"registry-card",kind:"http",upstreamStatus:503});expect(r.discoveredTotal).toBeNull();expect(r.receipts).toHaveLength(2);expect(fetch).toHaveBeenCalledTimes(3);});
 it("does not bypass affirmative negative discovery",async()=>{const fetch=fake({missing:true});await expect(searchPublicA2AJobs("research intern")).rejects.toMatchObject({phase:"registry-discovery",kind:"no-compatible-peer"});expect(fetch).toHaveBeenCalledTimes(2);});
 it("does not bypass a failing current peer card",async()=>{const fetch=fake({outage:true,failPeer:true});await expect(searchPublicA2AJobs("research intern")).rejects.toMatchObject({phase:"farro-card",kind:"http",upstreamStatus:403});expect(fetch).toHaveBeenCalledTimes(2);});
 it("rejects personal query data before any request",async()=>{const fetch=fake();await expect(searchPublicA2AJobs("my resume")).rejects.toThrow();expect(fetch).not.toHaveBeenCalled();});
});

describe("explicit Aback provider",()=>{
 it("verifies its unauthenticated 0.3 card and only returns labeled source links",async()=>{
  const fn=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url==="https://abackjobs.com/.well-known/agent-card.json")return json({protocolVersion:"0.3.0",url:"https://abackjobs.com/a2a",name:"Aback Jobs",description:"Read only",supportedInterfaces:[{url:"https://abackjobs.com/a2a",protocolBinding:"JSONRPC",protocolVersion:"0.3.0"}],skills:[{id:"search_jobs",name:"Search jobs",description:"Free read"}],security:[{}]});
   expect(url).toBe("https://abackjobs.com/a2a");expect(init?.credentials).toBe("omit");
   const req=JSON.parse(String(init?.body));expect(req.method).toBe("message/send");expect(req.params.message.parts[0].text).toContain("research intern");
   return json({jsonrpc:"2.0",id:req.id,result:{kind:"message",role:"agent",messageId:"test",metadata:{skill:"search_jobs",protocolVersion:"0.3.0"},parts:[{kind:"data",data:{jobs:[{title:"Fixture",company:"Example",location:"US",posted_at:null,url:"https://abackjobs.com/jobs/example"},{title:"Untrusted",company:"Example",location:"US",posted_at:null,url:"https://example.com/"}]}}]}});
  });
  vi.stubGlobal("fetch",fn);
  const r=await searchPublicA2AJobs("research intern","aback");
  expect(r.discoveryMode).toBe("direct-user-selected");expect(r.linkKind).toBe("provider");expect(r.jobs).toHaveLength(1);expect(r.receipts).toHaveLength(2);expect(fn).toHaveBeenCalledTimes(2);
 });
 it("does not automatically invoke Aback after Farro card refusal",async()=>{const fn=fake({failPeer:true});await expect(searchPublicA2AJobs("research intern","farro")).rejects.toMatchObject({phase:"farro-card",upstreamStatus:403});expect(fn).toHaveBeenCalledTimes(3);expect(fn.mock.calls.every(c=>!String(c[0]).includes("abackjobs.com"))).toBe(true);});
});

describe("separate provider REST details",()=>{
 it("uses only fixed public ID, no credentials and source data returned",async()=>{
  const fn=vi.fn(async(url:string,init?:RequestInit)=>{
   expect(url).toBe("https://abackjobs.com/api/v1/jobs/example123");expect(init?.credentials).toBe("omit");
   expect(init?.method).toBeUndefined();expect(init?.body).toBeUndefined();
   return json({id:"example123",title:"Test listing",company:"Example",url:"https://abackjobs.com/jobs/example123",level:"Internship",experience_years:null,skills:["Python"],description:"Synthetic provider detail text",status:"open"});
  });vi.stubGlobal("fetch",fn);
  const d=await readAbackJobDetails("example123");expect(d.receipt.operation).toBe("Public provider detail (REST)");expect(d.skills).toEqual(["Python"]);expect(d.experience).toBeNull();expect(fn).toHaveBeenCalledTimes(1);
 });
 it("rejects arbitrary URL or path before contacting provider",async()=>{const fn=vi.fn();vi.stubGlobal("fetch",fn);await expect(readAbackJobDetails("https://example.com")).rejects.toThrow();expect(fn).not.toHaveBeenCalled();});
});
