// External read-only peer test: the model is scripted, actual browser/remote bridge is live.
// Fake key only. Isolated browser allows loopback and one exact public hostname.
import assert from "node:assert/strict";
import {mkdtemp,writeFile} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2];if(!ref)throw Error("Pass pinned upstream checkout");
const edge=process.argv[3]||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const output=process.argv[4]||null;
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {MockRouter}=await imp("mock_router.mjs"),{ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
class ExternalPeerChrome extends ChromeLauncher {
 flags(){return super.flags().filter(x=>!x.startsWith("--proxy-server=")&&!x.startsWith("--host-resolver-rules=")).concat([]).map(x=>x==="about:blank"?"about:blank":x).toSpliced(-1,0,"--no-proxy-server","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE ::1, EXCLUDE pay.tnjobs.site");}
}
const key="sk-test-not-a-real-key";
const profile=await mkdtemp(path.join(os.tmpdir(),"tnjobs-peer-check-"));
const chrome=new ExternalPeerChrome(edge,9230,profile,path.join(profile,"edge.log"));
const router=new MockRouter(key,"",1,100);
let client,run;
try{
 await router.listen(8791);router.use("List up to three public data entry jobs in Chennai.",1);router.aim("tnjobs_pay",null);router.read("website_open_jobs",{work:"data_entry",place:"Chennai",limit:3});router.keep(true);
 await chrome.start();client=await CdpClient.connect(9230);run=new LinkCallRun(client,key);
 await run.open("http://127.0.0.1:8080/");
 await run.applySetup("http://127.0.0.1:8791/v1","gpt-5.2");
 await run.evaluate("window.__grinderActivity.setDiagnosticMode(true)");
 await run.turn("Ask TNJobs Pay for three public data entry jobs in Chennai.","allow",60000);
 await run.finish();
 const e=run.evidence();
 const external=e.requests.filter(r=>r.host==="pay.tnjobs.site");
 const liveData=external.filter(r=>r.path.startsWith("/data/"));
 const bodies=JSON.stringify(router.bodies);
 console.log(JSON.stringify({outcome:e.outcome,cards:e.cards,cardTexts:e.cardTexts,answer:e.finalAnswer,externalRequests:external.map(x=>({path:x.path,status:x.status})),keyLeaks:external.filter(r=>r.authorization||r.keyIn.length).length,model:"scripted test router, not real inference"},null,2));
 const activity=await run.evaluate("window.__grinderActivity.summary()"); assert.ok(activity.scripted); assert.ok(activity.peerCalls>=1&&activity.peerReplies>=1&&activity.receipts>=1,"Activity panel must reflect actual peer call and receipt"); console.log("ACTIVITY PANEL:",JSON.stringify(activity));
 if(output){await run.evaluate("document.querySelector('#career-activity').scrollIntoView({block:'start'});");const shot=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(output,Buffer.from(shot.data,"base64"));}
 assert.equal(e.outcome,"ended");assert.ok(e.cards>=1);assert.ok(external.some(r=>r.path==="/bridge/bridge-actions.js"));assert.ok(liveData.some(r=>r.status===200),"No live TNJobs data HTTP 200");assert.match(e.finalAnswer,/website_open_jobs said status succeeded/);assert.ok(external.every(r=>!r.authorization&&!r.keyIn.length),"Key leak");assert.ok(bodies.includes("jobs"),"No partner job result reached scripted model");
 // Print only public job fields from the recorded tool response, never excerpts/contacts.
 for(const b of router.bodies){const stack=[b];while(stack.length){const x=stack.pop();if(typeof x==="string"){try{stack.push(JSON.parse(x));}catch{}continue;}if(Array.isArray(x)){stack.push(...x);continue;}if(x&&typeof x==="object"){if(Array.isArray(x.jobs)){console.log("PUBLIC JOB DATA:",JSON.stringify(x.jobs.slice(0,3).map(j=>({title:j.title,company:j.company,place:j.place,pay:j.pay,url:j.url||j.link})),null,2));break;}stack.push(...Object.values(x));}}}
 console.log("PASS: consented external TNJobs read with scripted model; actual live data fetched, no external key.");
}finally{router.keep(false);if(run)await run.close();if(client)client.close();await chrome.stop();await router.close();}
