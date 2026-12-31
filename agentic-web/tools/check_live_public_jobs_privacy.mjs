import assert from "node:assert/strict";import {mkdtemp,writeFile} from "node:fs/promises";import {randomBytes} from "node:crypto";import path from "node:path";import os from "node:os";import {pathToFileURL} from "node:url";
const ref=process.argv[2],out=process.argv[3],origin="http://127.0.0.1:8082";
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {MockRouter}=await imp("mock_router.mjs"),{ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
const key="tk-"+randomBytes(32).toString("hex");let approved=0;
class ConsentRun extends LinkCallRun{
 onEvent(m){if(m.method==="Page.javascriptDialogOpening"&&m.params?.message?.startsWith("Allow read-only public job agent lookup?")&&approved===0){this.dialogs.push({text:this.scrub(m.params.message),at:Date.now()});approved++;this.client.send("Page.handleJavaScriptDialog",{accept:true},this.page).catch(()=>{});return;}return super.onEvent(m);}
}
class Router extends MockRouter{
 decide(_role,_tools,results,record){
 if(!results.length){assert.ok(record.tools.includes("website_search_public_job_agents"));return {tool:"website_search_public_job_agents",args:{query:"research intern"}};}
 const r=JSON.parse(results.at(-1));assert.equal(r.result.ok,true);assert.equal(r.result.source.name,"Farro Jobs");assert.equal(r.result.receipts.length,4);assert.ok(r.result.jobs.length>=1);
 this.result=r.result;return {text:"Actual Farro results (scripted model diagnostic): "+r.result.jobs.slice(0,3).map(j=>"["+j.title+"]("+j.applyUrl+")").join("\n")};
 }
}
const profile=await mkdtemp(path.join(os.tmpdir(),"grindup-farro-privacy-")),router=new Router(key,"",0,100),chrome=new ChromeLauncher("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",9238,profile,path.join(profile,"edge.log"));let client,run;
try{
 await router.listen(8793);await chrome.start();client=await CdpClient.connect(9238);run=new ConsentRun(client,key);await run.open(origin+"/agent-workspace");
 await run.waitFor("document.querySelector('#assistant-status')?.textContent.includes('Agent runtime ready')",30000,"Runtime ready");await run.applySetup("http://127.0.0.1:8793/v1","gpt-5.2");await run.evaluate("window.__grinderActivity.setDiagnosticMode(true)");
 await run.turn("Find three current research internship openings and show me their original employer job links.","decline",60000);await run.finish();
 const e=run.evidence(),calls=e.requests.filter(r=>r.path==="/api/agent-jobs");
 console.log(JSON.stringify({approved,calls:calls.map(r=>({status:r.status,authorization:r.authorization,keyIn:r.keyIn,cookies:r.cookies})),receipt:router.result?.receipts,jobCount:router.result?.jobs.length,trace:e.trace.tools},null,2));
 assert.equal(approved,1);assert.ok(calls.some(r=>r.status===200));assert.ok(calls.every(r=>!r.authorization&&!r.keyIn.length&&!r.cookies.length),"Public A2A request carried credentials");
 if(out){await run.evaluate("document.querySelector('#agent-app').scrollIntoView({block:'start'})");const shot=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(out,Buffer.from(shot.data,"base64"));}
 console.log("PASS: real external A2A read, explicit consent and no key/cookies, scripted model only");
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();await router.close();}
