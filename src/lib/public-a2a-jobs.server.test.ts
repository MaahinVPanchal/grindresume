// Mocked protocol responses only. No actual network, credentials or applicant data.
import { afterEach, describe, expect, it, vi } from "vitest";
import { searchPublicA2AJobs } from "./public-a2a-jobs.server";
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
