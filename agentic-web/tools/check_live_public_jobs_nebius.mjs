// Authorized single natural-language real BYOK test. Hard $0.009 gateway ceiling,
// 3 requests, 24KB input body, 512 generated tokens, exact one model. No fallback.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,writeFile} from "node:fs/promises";
import {createServer} from "node:http";
import {randomBytes} from "node:crypto";
import {Readable} from "node:stream";
import path from "node:path";import os from "node:os";import {pathToFileURL} from "node:url";
const ref=process.argv[2],output=process.argv[3],origin="http://127.0.0.1:8082";
if(!ref||!output)throw Error("Pass pinned upstream checkout and screenshot output.");
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
const scoped=execFileSync("wsl.exe",["-d","Ubuntu","-u","root","--","bash","-lc","sed -n 's/^CAREER_NEBIUS_API_KEY=//p' /root/.local/share/grindresume-otari/nebius-scoped-grindup.env"],{encoding:"utf8"}).trim();assert.match(scoped,/^tk-[A-Za-z0-9_-]{47,}$/);
const browserKey="tk-"+randomBytes(32).toString("hex"),model="Qwen/Qwen3-30B-A3B-Instruct-2507",pinned="openai:"+model;
const maxCalls=3,maxBody=24000,maxOutput=512,requests=[];let count=0,allowedDialog=0;
const srv=createServer(async(req,res)=>{
 const send=(code,body)=>{res.writeHead(code,{"Content-Type":"application/json"});res.end(JSON.stringify(body));};
 if(req.headers.origin&&req.headers.origin!==origin)return send(403,{error:"Origin denied"});
 if(req.headers.origin){res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");}
 if(req.method==="OPTIONS")return res.writeHead(204).end();
 if(req.headers.authorization!=="Bearer "+browserKey)return send(401,{error:"Local test key required"});
 if(req.method==="GET"&&req.url==="/api/v1/models")return send(200,{object:"list",data:[{id:model,object:"model",owned_by:"Qwen"}]});
 if(req.method!=="POST"||req.url!=="/api/v1/chat/completions")return send(403,{error:"Only chat completions allowed"});
 try{
  let bytes=0,parts=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>maxBody)return send(413,{error:"Request body limit"});parts.push(chunk);}
  const b=JSON.parse(Buffer.concat(parts).toString("utf8"));
  if(b.model!==model||!Array.isArray(b.messages)||b.n>1)return send(400,{error:"Model/request denied"});
  const safe=new Set(["model","messages","tools","tool_choice","temperature","top_p","stream","stream_options","max_tokens","max_completion_tokens","n","parallel_tool_calls","frequency_penalty","presence_penalty","stop","seed"]);
  if(Object.keys(b).some(k=>!safe.has(k))||b.messages.some(m=>m.content!==null&&m.content!==undefined&&typeof m.content!=="string")||(b.tools||[]).some(t=>t.type!=="function"))return send(400,{error:"Unsupported request"});
  if(count>=maxCalls)return send(429,{error:"One-time hard request cap reached"});
  b.model=pinned;b.n=1;delete b.max_completion_tokens;b.max_tokens=maxOutput;
  const forwarded=JSON.stringify(b);if(Buffer.byteLength(forwarded)>maxBody)return send(413,{error:"Forwarded request body limit"});
  count++;const rec={request:count,requestBytes:Buffer.byteLength(forwarded)};requests.push(rec);
  const upstream=await fetch("http://127.0.0.1:8000/api/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+scoped},body:forwarded,redirect:"error",signal:AbortSignal.timeout(50000)});
  rec.status=upstream.status;res.writeHead(upstream.status,{"Content-Type":upstream.headers.get("content-type")||"application/json"});
  if(upstream.body){const body=Readable.fromWeb(upstream.body);body.on("error",()=>res.end());body.pipe(res);}else res.end();
 }catch(e){if(!res.headersSent)send(502,{error:"Guarded gateway failed",type:e.name});else res.end();}
});
class ReadConsentRun extends LinkCallRun{
 onEvent(message){
  if(message.method==="Page.javascriptDialogOpening"&&message.params?.message?.startsWith("Allow read-only public job agent lookup?")&&message.params.message.includes("No account, personal data, model key or application will be shared.")&&allowedDialog===0){
   this.dialogs.push({text:this.scrub(message.params.message),at:Date.now()});allowedDialog++;
   this.client.send("Page.handleJavaScriptDialog",{accept:true},this.page).catch(()=>{});return;
  }
  return super.onEvent(message);
 }
}
await new Promise((resolve,reject)=>{srv.once("error",reject);srv.listen(8092,"127.0.0.1",resolve);});
const profile=await mkdtemp(path.join(os.tmpdir(),"grindup-nebius-real-")),chrome=new ChromeLauncher("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",9237,profile,path.join(profile,"edge.log"));let run,client;
try{
 await chrome.start();client=await CdpClient.connect(9237);run=new ReadConsentRun(client,browserKey);
 await run.open(origin+"/agent-workspace");
 await run.waitFor("document.querySelector('#assistant-status')?.textContent.includes('Agent runtime ready')",30000,"App ready");
 await run.applySetup("http://127.0.0.1:8092/api/v1",model);
 await run.turn("Find three current research internship openings and show me their original employer job links.","decline",90000);
 await run.finish();
 const e=run.evidence(),a2a=e.requests.filter(r=>r.path==="/api/agent-jobs");
 const scrub=v=>JSON.stringify(v).split(browserKey).join("<redacted>").split(scoped).join("<redacted>");
 await run.evaluate("document.querySelector('#agent-app').scrollIntoView({block:'start'})");
 const screenshot=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(output,Buffer.from(screenshot.data,"base64"));
 const summary={outcome:e.outcome,realRequests:requests,consentApproved:allowedDialog,privateKeyLeak:e.requests.filter(r=>r.authorization&&r.host!=="127.0.0.1:8092").length,actualA2ARequests:a2a.map(r=>({status:r.status,path:r.path,authorization:r.authorization,keyIn:r.keyIn,cookies:r.cookies})),trace:e.trace,answer:e.finalAnswer};console.log(scrub(summary));
 assert.ok(requests.some(r=>r.status===200),"No real inference");assert.equal(allowedDialog,1,"No explicit read consent");assert.ok(a2a.some(r=>r.status===200),"No successful live A2A lookup");
 assert.ok(e.trace.tools.some(t=>t.tool==="website_search_public_job_agents"&&t.status==="ok"),"No grounded action receipt");
 assert.ok(a2a.every(r=>!r.authorization&&!r.keyIn.length&&!r.cookies.length),"A2A request carried credentials");
 console.log("PASS: real natural BYOK autonomy, consent, and grounded public A2A lookup.");
}finally{
 if(run)await run.close();if(client)client.close();await chrome.stop();srv.closeAllConnections();await new Promise(resolve=>srv.close(resolve));console.log("Guarded model requests:",count);
}
