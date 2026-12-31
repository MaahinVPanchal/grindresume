// Reproducible positive-consent test. Requires pinned upstream clone and both local servers.
import assert from "node:assert/strict";
import {mkdtemp,mkdir} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2];
const edge=process.argv[3]||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
if(!ref)throw new Error("Pass path to pinned agentic-web reference checkout");
const imp=(name)=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",name)).href);
const {MockRouter}=await imp("mock_router.mjs");
const {ChromeLauncher}=await imp("chrome_launcher.mjs");
const {CdpClient}=await imp("cdp_client.mjs");
const {LinkCallRun}=await imp("link_call_run.mjs");
const key="sk-test-not-a-real-key";
const dir=await mkdtemp(path.join(os.tmpdir(),"career-link-"));
const profile=path.join(dir,"profile");
await mkdir(profile);
const router=new MockRouter(key,"",1,100);
const chrome=new ChromeLauncher(edge,9228,profile,path.join(dir,"edge.log"));
let client, run;
try{
 await router.listen(8791);
 router.use("List fictional Boston roles and requirements.",1);
 router.aim("cedar_board",null);
 router.keep(true);
 router.read("website_search_public_roles",{region:"Boston"});
 await chrome.start();
 client=await CdpClient.connect(9228);
 run=new LinkCallRun(client,key);
 await run.open("http://127.0.0.1:8080/");
 await run.applySetup("http://127.0.0.1:8791/v1","gpt-5.2");
 await run.turn("Ask Cedar Employer Board for Boston roles.","allow",45000);
 await run.finish();
 const e=run.evidence();
 const peer=e.requests.filter(r=>r.host==="localhost:8081");
 const requested=peer.map(r=>r.path);
 console.log(JSON.stringify({outcome:e.outcome,cards:e.cards,cardTexts:e.cardTexts,finalAnswer:e.finalAnswer,peerPaths:requested,peerKeyLeaks:peer.filter(r=>r.authorization||r.keyIn.length).length,routerCalls:router.records.length},null,2));
 assert.equal(e.outcome,"ended");
 assert.equal(e.cards,1);
 assert.ok(requested.includes("/bridge/bridge-actions.js"),"Cedar bridge should load");
 assert.match(e.finalAnswer,/website_search_public_roles said status succeeded/,"partner grounded action must succeed");
 const evidenceBodies=JSON.stringify(router.bodies);
 assert.match(evidenceBodies,/CEDAR-01/,"partner model must receive exact public fixture source ID");
 assert.match(evidenceBodies,/CEDAR-02/,"partner model must receive both Boston fixture records");
 console.log("The local fake router received grounded fixture IDs CEDAR-01 and CEDAR-02.");
 assert.ok(peer.every(r=>!r.authorization&&!r.keyIn.length),"fake key must not reach peer");
 console.log("PASS: positive consent browser exchange returned actual fictional peer data. No external inference.");
}finally{
 router.keep(false);
 if(run)await run.close();
 if(client)client.close();
 await chrome.stop();
 await router.close();
}

