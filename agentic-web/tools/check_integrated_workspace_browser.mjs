// Actual TanStack app route; scripted inference, genuine first-party data,
// actual native widgets and shared React demo workspace. No external network.
import assert from "node:assert/strict";
import {mkdtemp,writeFile,mkdir} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2];if(!ref)throw Error("Pass pinned upstream checkout");
const edge=process.argv[3]||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const output=process.argv[4]||null, origin=process.argv[5]||"http://127.0.0.1:8082";
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {MockRouter}=await imp("mock_router.mjs"),{ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
const target="GR-101";
class AppRouter extends MockRouter{
  chat(record,body){
    this.user=JSON.parse(body).messages.filter(x=>x.role==="user").at(-1)?.content||"";
    return super.chat(record,body);
  }
  decide(_role,_tools,results,record){
    const call=(tool,args={})=>{assert.ok(record.tools.includes(tool),`Missing capability ${tool}`);return {tool,args};};
    const receipts=results.map(JSON.parse);
    if(this.user.includes("Find OpenAI")){
      if(!receipts.length)return call("website_search_company_directory",{query:"OpenAI",limit:3});
      const r=receipts.at(-1);assert.equal(r.status,"succeeded");assert.equal(r.result.ok,true);
      const c=r.result.companies.find(x=>x.name==="OpenAI");assert.equal(c.domain,"openai.com");assert.equal(c.path,"/company/openai");
      return {text:`Found **${c.name}** in GrinderResume's actual public company directory. [Open its first-party company page](${origin+c.path}). This does not claim an open role.`};
    }
    const marker="\n\nCRUSE interaction: ",i=this.user.lastIndexOf(marker),interaction=i>=0?JSON.parse(this.user.slice(i+marker.length)):null;
    if(!receipts.length)return call("website_get_career_state");
    const state=receipts[0];assert.equal(state.status,"succeeded");assert.ok(state.result.workspace);
    if(interaction){
      const version=Number(interaction.componentId.match(/-v(\d+)$/)[1]), {id,availability}=interaction.values;
      assert.equal(version,state.result.workspace.workspaceVersion);assert.ok(state.result.workspace.savedRoles.some(r=>r.id===id));
      if(receipts.length===1)return call("website_record_demo_intent",{id,availability,expectedWorkspaceVersion:version});
      const r=receipts.at(-1);assert.equal(r.status,"succeeded");assert.equal(r.result.ok,true);
      return {text:`Fictional local intent saved: ${r.result.intent.id}, ${r.result.intent.availability}. Demo receipt ${r.result.intent.receiptId}. No actual application or private saved-role change.`};
    }
    if(receipts.length===1){assert.ok(state.result.coverage.roles.some(x=>x.id===target));return call("website_save_demo_role",{id:target});}
    const ws=receipts[1].result;assert.ok(ws.savedRoles.some(x=>x.id===target));
    if(receipts.some(r=>r.status==="accepted"))return {text:"Review this fictional intent in the interactive form. Nothing is sent to an employer."};
    return call("render_cruse",{presentation:{version:1,components:[{kind:"form",id:"demo-intent-form-v"+ws.workspaceVersion,title:"Fictional application intent",description:"Workspace version "+ws.workspaceVersion+". This is a local demo, not your authenticated Saved roles.",schema:{type:"object",properties:{id:{type:"string",title:"Shortlisted demo role",enum:ws.savedRoles.map(x=>x.id),"x-ui":{enumLabels:ws.savedRoles.map(x=>x.id+" | "+x.title)}},availability:{type:"string",title:"Simulated availability",enum:["February 2027","March 2027","Not decided"]}},required:["id","availability"]},submitLabel:"Review fictional intent"}]}});
  }
}
const key="sk-test-not-a-real-key", profile=await mkdtemp(path.join(os.tmpdir(),"grinder-integrated-"));
const router=new AppRouter(key,"",0,100),chrome=new ChromeLauncher(edge,9232,profile,path.join(profile,"edge.log"));
let client,run;
async function shot(name,expr){
 if(!output)return;if(expr)await run.evaluate(expr);
 const img=await client.send("Page.captureScreenshot",{format:"png"},run.page);
 await writeFile(path.join(output,name),Buffer.from(img.data,"base64"));
}
try{
 if(output)await mkdir(output,{recursive:true});
 await router.listen(8791);await chrome.start();client=await CdpClient.connect(9232);run=new LinkCallRun(client,key);
 await run.open(origin+"/agent-workspace");
 await run.waitFor("document.querySelector('#assistant-status')?.textContent.includes('Agent runtime ready')",30000,"Integrated route runtime ready");
 assert.ok(await run.evaluate(`Array.from(document.querySelectorAll('nav a')).some(a=>a.getAttribute('href')==='/agent-workspace'&&a.textContent.includes('Agent Workspace'))`));
 assert.ok(await run.evaluate("document.querySelector('h1')?.textContent==='Agent Workspace'"));
 assert.ok(await run.evaluate(`Array.from(document.querySelectorAll('a')).some(a=>a.getAttribute('href')==='/saved')`));
 assert.ok(await run.evaluate(`document.querySelector('[aria-label="Privacy boundary"]').textContent.includes('never reads')`));
 await run.evaluate(`(()=>{const i=document.querySelector('input[aria-label="Search public company directory"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'OpenAI');i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
 await run.waitFor(`document.querySelector('[data-public-directory] a[href="/company/openai"]')?.textContent.includes('OpenAI')`,10000,"Actual directory link");
 await shot("integrated-agent-workspace.png","window.scrollTo(0,0)");
 await run.applySetup("http://127.0.0.1:8791/v1","gpt-5.2");
 await run.evaluate("window.__grinderActivity.setDiagnosticMode(true)");
 await run.turn("Find OpenAI in GrinderResume's public company directory.","decline",60000);
 assert.equal(run.outcome,"ended");
 const tool=await run.evaluate("window.__nsweb.trace.events.some(e=>e.kind==='tool'&&e.tool==='website_search_company_directory'&&e.phase==='end'&&e.resultPreview?.includes('succeeded'))");assert.ok(tool);
 const activity=await run.evaluate("window.__grinderActivity.summary()");assert.ok(activity.scripted&&activity.receipts>=1);
 assert.ok(await run.evaluate("document.querySelector('#agent-app .ns-msgs').textContent.includes('Found OpenAI')"));
 assert.ok(await run.evaluate(`Array.from(document.querySelectorAll('#agent-app .ns-msgs a')).some(a=>a.getAttribute('href')===${JSON.stringify(origin+"/company/openai")})`));
 await shot("integrated-directory-agent.png","document.querySelector('#agent-app').scrollIntoView({block:'start'})");
 await shot("integrated-activity-panel.png","document.querySelector('#career-activity').scrollIntoView({block:'start'})");
 await run.evaluate("document.querySelector('#fictional-workspace').open=true");
 await run.turn("Shortlist fictional role GR-101 and review a fictional application intent.","decline",60000);
 assert.equal(run.outcome,"ended");
 assert.ok(await run.evaluate("document.querySelector('[data-demo-workspace]').textContent.includes('GR-101')"));
 const form="Array.from(document.querySelectorAll('#agent-app [data-component-id^=demo-intent-form-v]')).at(-1)";
 assert.ok(await run.evaluate(`Boolean(${form}?.querySelector('form.ns-w-form'))`));
 await run.evaluate(`(()=>{const w=${form};const s=w.querySelectorAll('select');s[0].value='GR-101';s[1].value='February 2027';for(const x of s)x.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
 await shot("integrated-cruse-form.png","document.querySelector('#agent-app').scrollIntoView({block:'start'})");
 await run.evaluate(`(()=>{(${form}).querySelector('button[type=submit]').click();return true})()`);
 const reviewVisible="Boolean(Array.from(document.querySelectorAll('dialog[open]')).find(d=>d.textContent.includes('record_demo_intent')))";
 await run.waitFor(reviewVisible,20000,"Native Review dialog");
 const review=await run.evaluate("Array.from(document.querySelectorAll('dialog[open]')).find(d=>d.textContent.includes('record_demo_intent')).innerText");
 assert.ok(review.includes("expectedWorkspaceVersion")&&review.includes("GR-101")&&review.includes("February 2027"));
 assert.ok(await run.evaluate("document.querySelector('[data-demo-receipt]').textContent.includes('No fictional intent recorded')"));
 await shot("integrated-cruse-review.png",null);
 await run.evaluate("Array.from(document.querySelectorAll('dialog[open] button')).find(b=>b.textContent==='Confirm actions').click()");
 await run.waitFor("document.querySelector('.ns-inputbar')?.dataset.turnActive==='false'",20000,"Review completion");
 const receipt=await run.evaluate("document.querySelector('[data-demo-receipt]').textContent");
 assert.match(receipt,/GR-101.*February 2027.*DEMO-[0-9A-F-]{36}/);
 await shot("integrated-shared-receipt.png","document.querySelector('#fictional-workspace').scrollIntoView({block:'start'})");
 await run.finish();const evidence=run.evidence();
 assert.ok(router.records.some(r=>r.tools?.includes("website_search_company_directory")));
 assert.ok(evidence.requests.every(r=>!r.authorization||r.host==="127.0.0.1:8791"),"Auth reached an unexpected host");
 const chatCalls=router.records.filter(r=>r.model).length;
 console.log("PASS: real app Shell route, same actual company data + link, native CRUSE/confirmation and same React demo receipt, no paid inference.");
 console.log(JSON.stringify({scripted:true,route:origin+"/agent-workspace",company:"OpenAI",path:"/company/openai",receipt,chatCalls,toolCalls:router.toolCalls},null,2));
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();await router.close();}

