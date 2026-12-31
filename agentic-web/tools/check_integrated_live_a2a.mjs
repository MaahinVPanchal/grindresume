import assert from "node:assert/strict";
import {mkdtemp,writeFile,mkdir} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2], output=process.argv[3]||"agentic-web/docs/evidence";
const origin=process.argv[4]||"http://127.0.0.1:8082";
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
const profile=await mkdtemp(path.join(os.tmpdir(),"grinder-live-a2a-"));
const chrome=new ChromeLauncher("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",9234,profile,path.join(profile,"edge.log"));
let client,run;
async function shot(name,expression){await run.evaluate(expression);const img=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(path.join(output,name),Buffer.from(img.data,"base64"));}
try{
 await mkdir(output,{recursive:true});await chrome.start();client=await CdpClient.connect(9234);run=new LinkCallRun(client,"unused-test-no-auth");
 await run.open(origin+"/agent-workspace");
 const section="#live-agent-jobs";
 await run.waitFor("Boolean(document.querySelector('#live-agent-jobs'))",30000,"live job search");
 await run.waitFor("document.querySelector('#assistant-status')?.textContent.includes('Agent runtime ready')",30000,"React hydration");
 assert.ok(await run.evaluate("document.querySelector('#fictional-workspace').open===false"));
 assert.ok(await run.evaluate("document.querySelector('#live-agent-jobs').parentElement.querySelector('button[type=submit],form button').disabled"));
 await run.evaluate("(()=>{const i=document.querySelector('[aria-label=\"Public job keywords\"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'research intern');i.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
 await run.evaluate("document.querySelector('#live-agent-jobs').parentElement.querySelector('input[type=checkbox]').click()");
 await run.waitFor("!document.querySelector('#live-agent-jobs').parentElement.querySelector('form button').disabled",5000,"consent enabled");
 await run.evaluate("document.querySelector('#live-agent-jobs').parentElement.querySelector('form button').click()");
 await run.waitFor("Boolean(document.querySelector('[data-live-a2a-result]'))||Boolean(document.querySelector('#live-agent-jobs').parentElement.querySelector('[role=alert]'))",30000,"live A2A response");
 console.log(await run.evaluate("document.querySelector('#live-agent-jobs').parentElement.innerText.slice(0,600)"));
 const evidence=await run.evaluate("document.querySelector('[data-live-a2a-evidence]').innerText");
 assert.match(evidence,/Actual A2A response received/);assert.match(evidence,/Farro Jobs/);assert.equal((evidence.match(/HTTP 200/g)||[]).length,4);
 const jobs=await run.evaluate("Array.from(document.querySelectorAll('[data-live-a2a-result] article')).slice(1).map(a=>({title:a.querySelector('h4').innerText,url:a.querySelector('a[target=_blank]').href}))");
 assert.ok(jobs.length>0&&jobs.every(j=>j.url.startsWith('https://')));
 await shot("integrated-live-a2a-evidence.png","document.querySelector('[data-live-a2a-evidence]').scrollIntoView({block:'start'})");
 await shot("integrated-live-a2a-jobs.png","document.querySelector('[data-live-a2a-result] h3').scrollIntoView({block:'start'})");
 await run.evaluate("Array.from(document.querySelectorAll('[data-live-a2a-result] button')).find(b=>b.innerText==='Save role').click()");
 await run.waitFor("Boolean(Array.from(document.querySelectorAll('[data-live-a2a-result] a')).find(a=>a.innerText==='Sign in to save'))",12000,"guest save uses existing sign-in gate");
 await shot("integrated-live-a2a-save-gate.png","document.querySelector('[data-live-a2a-result] h3').scrollIntoView({block:'start'})");
 console.log(JSON.stringify({pass:true,evidence,jobs,saveGate:"Sign in to save observed; no DB write",fictionalLabCollapsed:true},null,2));
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();}
