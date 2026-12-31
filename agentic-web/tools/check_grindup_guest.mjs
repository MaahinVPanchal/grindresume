import assert from "node:assert/strict";
import {mkdtemp,writeFile,mkdir} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2],output=process.argv[3]||"agentic-web/docs/evidence",origin=process.argv[4]||"http://127.0.0.1:8082";
const req={jsonrpc:"2.0",id:"test-no-grant",method:"SendMessage",params:{message:{messageId:"test",role:"ROLE_USER",parts:[{mediaType:"application/json",data:{skill:"submit_application",arguments:{}}}]}}};
const cardResponse=await fetch(origin+"/.well-known/agent-card.json"),card=await cardResponse.json();
assert.equal(cardResponse.status,200);assert.equal(card.supportedInterfaces[0].url,origin+"/api/grindup-a2a");assert.ok(card.skills.some(s=>s.id==="submit_application"));
const deny=await fetch(origin+"/api/grindup-a2a",{method:"POST",headers:{"Content-Type":"application/json","A2A-Version":"1.0"},body:JSON.stringify(req)});assert.equal(deny.status,401);
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
const profile=await mkdtemp(path.join(os.tmpdir(),"grindup-guest-"));
const chrome=new ChromeLauncher("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",9235,profile,path.join(profile,"edge.log"));
let client,run;
async function shot(name){const img=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(path.join(output,name),Buffer.from(img.data,"base64"));}
try{
 await mkdir(output,{recursive:true});await chrome.start();client=await CdpClient.connect(9235);run=new LinkCallRun(client,"unused-test-no-auth");
 await run.open(origin+"/grindup");await run.waitFor("document.querySelector('h1')?.textContent==='GrindUp'",30000,"GrindUp route");
 // Wait for browser hydration before clicking. No job search or production database operation.
 await run.waitFor("Boolean(document.querySelector('input[aria-label=\"GrindUp role keywords\"]'))",30000,"search UI");
 await run.waitFor("document.querySelector('[data-grindup-auth-ready]')?.dataset.grindupAuthReady==='true'",30000,"React auth hydration");
 await shot("grindup-guest-workspace.png");
 await run.evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.innerText==='Employer dashboard').click()");
 await run.waitFor("document.body.innerText.includes('Sign in to publish your own roles')",10000,"employer sign-in gate");
 await shot("grindup-guest-employer-gate.png");
 console.log("PASS: actual GrindUp route/card and HTTP 401 without grant; guest employer UI requires sign-in, no production DB requests");
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();}
