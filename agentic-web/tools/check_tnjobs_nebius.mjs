// One-time capped cloud inference test. No provider credential reaches the browser.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,writeFile} from "node:fs/promises";
import {createServer} from "node:http";
import {randomBytes} from "node:crypto";
import {Readable} from "node:stream";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2]; if(!ref)throw Error("Pass pinned upstream checkout");
const edge=process.argv[3]||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",output=process.argv[4]||null;
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
class ExternalPeerChrome extends ChromeLauncher{
 flags(){return super.flags().filter(x=>!x.startsWith("--proxy-server=")&&!x.startsWith("--host-resolver-rules=")).toSpliced(-1,0,"--no-proxy-server","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE ::1, EXCLUDE pay.tnjobs.site");}
}
const scoped=execFileSync("wsl.exe",["-d","Ubuntu","--","bash","-lc","sed -n 's/^CAREER_NEBIUS_API_KEY=//p' /root/.local/share/grindresume-otari/nebius-scoped-final.env"],{encoding:"utf8"}).trim();
assert.match(scoped,/^tk-[A-Za-z0-9_-]{47,}$/);
const browserKey="tk-"+randomBytes(32).toString("hex");
const model="openai/gpt-oss-120b", pinned="openai:openai/gpt-oss-120b";
// Full-context ceiling: 4 x (131072 * $0.15 + 1024 * $0.60) / 1M = $0.0811008. Prior two Qwen tests settled $0.000725.
const maxCalls=4, maxOutput=1024, maxBody=32768;
const requests=[];
const allowedOrigins=new Set(["http://127.0.0.1:8080","http://localhost:8081"]);
let count=0;
// The third-party page origin is not authorized to make inference: official remote
// network executes in the invoking website's browser runtime, not at the peer.

const srv=createServer(async(req,res)=>{
  const send=(code,body)=>{res.writeHead(code,{"Content-Type":"application/json"});res.end(JSON.stringify(body))};
  const origin=req.headers.origin;
  if(origin&&!allowedOrigins.has(origin))return send(403,{error:"Origin denied"});
  if(origin){res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");}
  if(req.method==="OPTIONS")return res.writeHead(204).end();
  if(req.headers.authorization!=="Bearer "+browserKey)return send(401,{error:"Local test key required"});
  if(req.method==="GET"&&req.url==="/api/v1/models")return send(200,{object:"list",data:[{id:model,object:"model",owned_by:"openai"}]});
  if(req.method!=="POST"||req.url!=="/api/v1/chat/completions")return send(403,{error:"Only chat completions allowed"});
  try{
    let bytes=0,parts=[]; for await(const chunk of req){bytes+=chunk.length;if(bytes>maxBody)return send(413,{error:"Request body limit"});parts.push(chunk);}
    const b=JSON.parse(Buffer.concat(parts).toString("utf8"));
    if(b.model!==model||!Array.isArray(b.messages)||b.n>1)return send(400,{error:"Model/request denied"});
    const safe=new Set(["model","messages","tools","tool_choice","temperature","top_p","stream","stream_options","max_tokens","max_completion_tokens","n","parallel_tool_calls","frequency_penalty","presence_penalty","stop","seed"]);
    if(Object.keys(b).some(k=>!safe.has(k)))return send(400,{error:"Unsupported request property"});
    if(b.messages.some(m=>m.content!==null&&m.content!==undefined&&typeof m.content!=="string"))return send(400,{error:"Only text messages allowed"});
    if((b.tools||[]).some(t=>t.type!=="function"))return send(400,{error:"Only function tools allowed"});
    if(count>=maxCalls)return send(429,{error:"One-time hard request cap reached"});
    count++;
    // Exactly one named provider, one completion choice, no model fallback or paid tools.
    b.model=pinned;b.n=1;delete b.max_completion_tokens;b.max_tokens=maxOutput;
    const rec={request:count,requestBytes:bytes}; requests.push(rec);
    const upstream=await fetch("http://127.0.0.1:8000/api/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+scoped},body:JSON.stringify(b),redirect:"error",signal:AbortSignal.timeout(80000)});
    rec.status=upstream.status;
    res.writeHead(upstream.status,{"Content-Type":upstream.headers.get("content-type")||"application/json"});
    if(upstream.body){const body=Readable.fromWeb(upstream.body);body.on("error",()=>res.end());body.pipe(res);}
    else res.end();
  }catch(e){if(!res.headersSent)send(502,{error:"Guarded gateway failed",type:e.name});else res.end();}
});
await new Promise((resolve,reject)=>{srv.once("error",reject);srv.listen(8092,"127.0.0.1",resolve);});
const profile=await mkdtemp(path.join(os.tmpdir(),"career-nebius-"));
const chrome=new ExternalPeerChrome(edge,9232,profile,path.join(profile,"edge.log"));
let client,run;
try{
 await chrome.start();client=await CdpClient.connect(9232);run=new LinkCallRun(client,browserKey);
 await run.open("http://127.0.0.1:8080/");
 await run.applySetup("http://127.0.0.1:8092/api/v1",model);
 await run.turn("Find three current data-entry job openings in Chennai and show me their original links.","allow",125000);
 await run.finish();
 const e=run.evidence(),remote=e.requests.filter(r=>r.host==="pay.tnjobs.site");
 const clean=v=>JSON.stringify(v).split(browserKey).join("<redacted>").split(scoped).join("<redacted>");
 console.log(clean({outcome:e.outcome,answer:e.finalAnswer,consent:e.cardTexts,guardedRequests:requests,externalData:remote.filter(r=>r.path.startsWith("/data/")).map(r=>({path:r.path,status:r.status})),externalKeyLeaks:remote.filter(r=>r.authorization||r.keyIn.length).length,toolTrace:e.trace}));
 if(output){await run.evaluate("document.querySelector('#assistant').scrollIntoView({block:'start'});");const shot=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(output,Buffer.from(shot.data,"base64"));}
 assert.ok(requests.some(r=>r.status===200),"No real inference");assert.equal(e.outcome,"ended");assert.ok(e.cards>=1);assert.ok(remote.some(r=>r.path==="/data/jobs"&&r.status===200),"No real external data");assert.ok(remote.every(r=>!r.authorization&&!r.keyIn.length),"Key leak");assert.ok(e.trace.tools.some(t=>t.tool==="website_open_jobs"&&t.status==="ok"),"No successful grounded read in trace");assert.doesNotMatch(e.finalAnswer,/did not finish|error|timed out/i);
 console.log("PASS: real cloud BYOK external peer grounded read; four-call cap enforced");
}finally{
 if(run)await run.close();if(client)client.close();await chrome.stop();srv.closeAllConnections();await new Promise(resolve=>srv.close(resolve)); console.log("Total guarded requests:",count);
}
