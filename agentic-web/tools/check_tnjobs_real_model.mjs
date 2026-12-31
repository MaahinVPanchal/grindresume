// Bounded real BYOK external public read. No external model provider allowed.
// The key is read privately from WSL and used only with the local gateway.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,writeFile} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2];if(!ref)throw Error("Pass pinned upstream checkout");
const edge=process.argv[3]||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", output=process.argv[4]||null;
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
class ExternalPeerChrome extends ChromeLauncher{
 flags(){return super.flags().filter(x=>!x.startsWith("--proxy-server=")&&!x.startsWith("--host-resolver-rules=")).toSpliced(-1,0,"--no-proxy-server","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE ::1, EXCLUDE pay.tnjobs.site");}
}
const key=execFileSync("wsl.exe",["-d","Ubuntu","--","bash","-lc","sed -n 's/^CAREER_LOCAL_API_KEY=//p' /root/.local/share/grindresume-otari/local.env"],{encoding:"utf8"}).trim();
if(!/^tk-[A-Za-z0-9_-]{47,}$/.test(key))throw Error("Local inference key missing or invalid");
const profile=await mkdtemp(path.join(os.tmpdir(),"career-tnjobs-real-"));
const chrome=new ExternalPeerChrome(edge,9232,profile,path.join(profile,"edge.log"));
let run,client;
try{
 await chrome.start();client=await CdpClient.connect(9232);run=new LinkCallRun(client,key);
 await run.open("http://127.0.0.1:8080/");
 await run.applySetup("http://127.0.0.1:8000/api/v1","alibaba/qwen3-0.6b");
 await run.turn('Use the tnjobs_pay partner tool with exactly {"request":"List up to 3 public data_entry jobs in Chennai, India."}. No profile data. Use the peer tool result, then list job title and employer only. /no_think',"allow",125000);
 await run.finish();
 const e=run.evidence(), calls=e.requests.filter(r=>r.host==="127.0.0.1:8000"&&r.path.includes("/chat/completions")), remote=e.requests.filter(r=>r.host==="pay.tnjobs.site");
 const trace=JSON.stringify(e.trace).split(key).join("<redacted>");
 console.log(JSON.stringify({outcome:e.outcome,answer:e.finalAnswer,consent:e.cardTexts,localGatewayRequests:calls.map(c=>({status:c.status,path:c.path})),externalData:remote.filter(r=>r.path.startsWith("/data/")).map(r=>({path:r.path,status:r.status})),externalKeyLeaks:remote.filter(r=>r.authorization||r.keyIn.length).length,toolTrace:trace.slice(0,10000)},null,2).split(key).join("<redacted>"));
 if(output){await run.evaluate("document.querySelector('#assistant').scrollIntoView({block:'start'});"); const shot=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(output,Buffer.from(shot.data,"base64"));}
 assert.equal(e.outcome,"ended");assert.ok(calls.some(r=>r.status===200));assert.ok(e.cards>=1);assert.ok(remote.some(r=>r.path==="/data/jobs"&&r.status===200),"No real external data");assert.ok(remote.every(r=>!r.authorization&&!r.keyIn.length),"Key leak");assert.ok(e.trace.tools.some(t=>t.tool==="website_open_jobs"&&t.status==="ok"),"No successful grounded read in trace");assert.doesNotMatch(e.finalAnswer,/did not finish|error|timed out/i);console.log("PASS: real BYOK external partner grounded action");
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();}
