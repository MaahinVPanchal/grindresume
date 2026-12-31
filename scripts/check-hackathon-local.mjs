import assert from "node:assert/strict";
const base=process.argv[2]||"http://127.0.0.1:8084";
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(base))throw Error("Configured local smoke server only.");
const docs=["/agent-workspace/agent-manifest.json","/agent-workspace/career_network.network.json","/agent-workspace/links.json","/agent-workspace/agent-mcp.json","/agent-workspace/.well-known/nsdeploy.json","/agent-workspace/.well-known/nsdeploy-agent.json","/agent-workspace/bridge/agent-manifest.json","/.well-known/agent-card.json"];
for(const route of docs){const r=await fetch(base+route,{headers:{Origin:"https://smoke.invalid"}});assert.equal(r.status,200,route);assert.equal(r.headers.get("access-control-allow-origin"),"*",route);assert.ok(await r.json());}
for(const [route,content] of [["/agent-workspace","Agent Workspace"],["/grindup","GrindUp"],["/agent-workspace/runtime/index.js","export"]]){
 const r=await fetch(base+route,{headers:{Origin:"https://smoke.invalid"}});assert.equal(r.status,200,route);assert.equal(r.headers.get("access-control-allow-origin"),null,route);assert.ok((await r.text()).includes(content),route);
}
const deny=await fetch(base+"/api/agent-jobs",{method:"POST",headers:{Origin:"https://smoke.invalid","Content-Type":"application/json"},body:'{"query":"research intern"}'});assert.equal(deny.status,403,"cross-origin read blocked before upstream");
const credential=await fetch(base+"/api/agent-jobs",{method:"POST",headers:{Origin:base,"Content-Type":"application/json",Authorization:"Bearer synthetic-smoke-only"},body:'{"query":"research intern"}'});assert.equal(credential.status,400,"credentials rejected before upstream");
const card=await (await fetch(base+"/.well-known/agent-card.json")).json();assert.equal(card.supportedInterfaces[0].url,base+"/api/grindup-a2a");
const grantless=await fetch(base+"/api/grindup-a2a",{method:"POST",headers:{"Content-Type":"application/json","A2A-Version":"1.0"},body:JSON.stringify({jsonrpc:"2.0",id:"smoke",method:"SendMessage",params:{message:{messageId:"smoke",role:"ROLE_USER",parts:[{mediaType:"application/json",data:{skill:"submit_application",arguments:{}}}]}}})});
assert.equal(grantless.status,401,"unauthorized grantless submission");console.log("PASS: 8 public discovery CORS documents, normal app + GrindUp + runtime, same-origin/privacy rejection, correct card origin and grantless write denial. No upstream or private DB operation.");
