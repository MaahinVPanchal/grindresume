// Real local browser integration. Key is read from WSL's root-only owner file,
// passed only to isolated browser memory; no key is printed or committed.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,mkdir} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2];
const edge=process.argv[3]||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
if(!ref)throw Error("Pass the pinned upstream reference checkout");
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
const script="sed -n 's/^CAREER_LOCAL_API_KEY=//p' /root/.local/share/grindresume-otari/local.env";
const key=execFileSync("wsl.exe",["-d","Ubuntu","--","bash","-lc",script],{encoding:"utf8"}).trim();
if(!/^tk-[A-Za-z0-9_-]{47,}$/.test(key)) throw Error("Local inference key missing or invalid");
const profile=await mkdtemp(path.join(os.tmpdir(),"career-local-model-"));
const chrome=new ChromeLauncher(edge,9229,profile,path.join(profile,"edge.log"));
let client,run;
try{
 await chrome.start();client=await CdpClient.connect(9229);run=new LinkCallRun(client,key);
 await run.open("http://127.0.0.1:8080/");
 await run.applySetup("http://127.0.0.1:8000/api/v1","alibaba/qwen3-4b");
 await run.turn("Please use the Cedar Employer Board partner tool for fictional Boston roles, and tell me the exact source IDs. Use the peer, not the local catalog. /no_think","allow",240000);
 await run.finish();
 const e=run.evidence();
 const peer=e.requests.filter(r=>r.host==="localhost:8081");
 const calls=e.requests.filter(r=>r.host==="127.0.0.1:8000"&&r.path.includes("/chat/completions"));
 console.log(JSON.stringify({outcome:e.outcome,cards:e.cards,cardTexts:e.cardTexts,answer:e.finalAnswer,localGatewayRequests:calls.length,peerBridgeReached:peer.some(r=>r.path==="/bridge/bridge-actions.js"),peerKeyLeaks:peer.filter(r=>r.authorization||r.keyIn.length).length},null,2).split(key).join("<redacted>"));
 assert.equal(e.outcome,"ended");
 assert.ok(calls.length>0,"No actual local gateway model request");
 assert.ok(e.cards>=1,"No peer consent card");
 assert.ok(peer.some(r=>r.path==="/bridge/bridge-actions.js"),"No actual peer bridge call");
 assert.match(e.finalAnswer,/CEDAR-01|CEDAR-02/,"Real assistant answer did not return peer fixture source IDs");
 assert.ok(peer.every(r=>!r.authorization&&!r.keyIn.length),"Key leaked to peer");
 console.log("PASS: real local model browser peer exchange.");
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();}
