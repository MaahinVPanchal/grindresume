// One bounded real BYOK browser read; no external agent or external model contacted.
// The local key is loaded only into the isolated browser; it is never printed.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {mkdtemp,writeFile} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2];if(!ref)throw Error("Pass pinned upstream checkout");
const edge=process.argv[3]||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", output=process.argv[4]||null;
const model=process.argv[5]||"alibaba/qwen3-4b"; if(!["alibaba/qwen3-4b","alibaba/qwen3-0.6b"].includes(model)) throw Error("Only local verified Ollama models are permitted");
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
const key=execFileSync("wsl.exe",["-d","Ubuntu","--","bash","-lc","sed -n 's/^CAREER_LOCAL_API_KEY=//p' /root/.local/share/grindresume-otari/local.env"],{encoding:"utf8"}).trim();
if(!/^tk-[A-Za-z0-9_-]{47,}$/.test(key))throw Error("Local inference key missing or invalid");
const profile=await mkdtemp(path.join(os.tmpdir(),"career-single-tool-"));
const chrome=new ChromeLauncher(edge,9231,profile,path.join(profile,"edge.log"));
let run,client;
try{
 await chrome.start();client=await CdpClient.connect(9231);run=new LinkCallRun(client,key);
 await run.open("http://127.0.0.1:8080/");
 await run.applySetup("http://127.0.0.1:8000/api/v1",model);
 await run.turn("Call website_get_career_state with exactly empty JSON object {}. The tool has NO parameters. Do not pass description, request or any keys. Then reply with the fictional candidate degree from the tool result only. /no_think","decline",125000);
 await run.finish();
 const e=run.evidence(), calls=e.requests.filter(r=>r.host==="127.0.0.1:8000"&&r.path.includes("/chat/completions"));
 const trace=JSON.stringify(e.trace).split(key).join("<redacted>");
 console.log(JSON.stringify({outcome:e.outcome,answer:e.finalAnswer,localGatewayRequests:calls.map(c=>({status:c.status,path:c.path})),toolTrace:trace.slice(0,5000)},null,2).split(key).join("<redacted>"));
 if(output){await run.evaluate("document.querySelector('#assistant').scrollIntoView({block:'start'});"); const shot=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(output,Buffer.from(shot.data,"base64"));}
 assert.equal(e.outcome,"ended");assert.ok(calls.some(c=>c.status===200));assert.ok(e.trace.tools.some(t=>t.tool==="website_get_career_state"&&t.status==="ok"),"No completed grounded site action in trace");assert.match(e.finalAnswer,/Bachelor/i);assert.doesNotMatch(e.finalAnswer,/did not finish|error|timed out/i);console.log("PASS: real local model/browser grounded single read");
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();}
