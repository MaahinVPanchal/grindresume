// Scripted diagnostic of the exact native CRUSE form-to-action flow. This router
// NEVER calls an LLM; the actual browser runtime renders, validates, confirms,
// executes the site's shared workspace action, and returns its real receipt.
import assert from "node:assert/strict";
import {mkdtemp,writeFile,mkdir} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
import {availabilityOptions} from "../career/workspace.js";
const ref=process.argv[2];if(!ref)throw Error("Pass pinned upstream checkout");
const edge=process.argv[3]||"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", output=process.argv[4]||null;
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {MockRouter}=await imp("mock_router.mjs"),{ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
const target="GR-101";
class IntentRouter extends MockRouter {
  chat(record,body){
    const parsed=JSON.parse(body);
    this.lastUser=parsed.messages.filter(x=>x.role==="user").at(-1)?.content||"";
    return super.chat(record,body);
  }
  decide(_role,tools,results,record){
    const call=(tool,args={})=>{assert.ok(record.tools.includes(tool),`Tool not advertised: ${tool}`);return {tool,args};};
    const receipts=results.map(JSON.parse);
    const interactionMark="\n\nCRUSE interaction: ";
    const ix=this.lastUser.lastIndexOf(interactionMark), interaction=ix>=0?JSON.parse(this.lastUser.slice(ix+interactionMark.length)):null;
    if(!receipts.length)return call("website_get_career_state");
    const state=receipts[0];assert.equal(state.status,"succeeded");assert.ok(state.result.workspace);
    if(interaction){
      const values=interaction.values;assert.equal(interaction.kind,"form");assert.equal(interaction.componentId,"demo-intent-form");
      assert.ok(state.result.workspace.savedRoles.some(x=>x.id===values.id));assert.ok(availabilityOptions.includes(values.availability));
      if(receipts.length===1)return call("website_record_demo_intent",{id:values.id,availability:values.availability});
      const last=receipts.at(-1);
      if(last.status==="cancelled")return {text:"Cancelled. Nothing was submitted, and your fictional intent is unchanged."};
      assert.equal(last.status,"succeeded");assert.equal(last.result.ok,true);assert.equal(last.result.intent.availability,values.availability);
      return {text:`Fictional intent saved locally: ${last.result.intent.roleTitle} (${last.result.intent.id}), ${last.result.intent.availability}. No real application was sent. You can see the same saved intent in your normal workspace.`};
    }
    let workspace=state.result.workspace;
    const shouldSave=this.lastUser.includes("Shortlist");
    if(shouldSave&&receipts.length===1){
      assert.ok(state.result.coverage.roles.some(x=>x.id===target));return call("website_save_demo_role",{id:target});
    }
    if(shouldSave){assert.equal(receipts[1].status,"succeeded");assert.equal(receipts[1].result.ok,true);workspace=receipts[1].result;}
    const priorForm=receipts.some(r=>r.status==="accepted"&&r.componentIds?.includes("demo-intent-form"));
    if(priorForm)return {text:"Here is your interactive fictional application-intent form. Select a shortlisted role and availability, then review. Nothing is sent outside this tab."};
    assert.ok(workspace.savedRoles.length);
    // Enum choices come from the real returned shortlist; the availability enum
    // is the same published fixture schema that the action validates.
    return call("render_cruse",{presentation:{version:1,components:[{kind:"form",id:"demo-intent-form",title:"Fictional application intent",description:"Choose a shortlisted role and simulated availability. No real application will be sent.",schema:{type:"object",properties:{
      id:{type:"string",title:"Shortlisted role",enum:workspace.savedRoles.map(x=>x.id),"x-ui":{enumLabels:workspace.savedRoles.map(x=>x.id+" · "+x.title)}},
      availability:{type:"string",title:"Simulated availability",enum:availabilityOptions}
    },required:["id","availability"]},submitLabel:"Review fictional intent"}]}});
  }
}
const key="sk-test-not-a-real-key", profile=await mkdtemp(path.join(os.tmpdir(),"career-cruse-"));
const router=new IntentRouter(key,"",0,100),chrome=new ChromeLauncher(edge,9232,profile,path.join(profile,"edge.log"));
let client,run;
const latestForm="Array.from(document.querySelectorAll('#agent-app [data-component-id=demo-intent-form]')).at(-1)";
const noIntent="document.querySelector('#intent-result').textContent.includes('No fictional intent recorded')";
const reviewVisible="Boolean(Array.from(document.querySelectorAll('dialog[open]')).find(d=>d.textContent.includes('record_demo_intent')))";
const savedRole="document.querySelector('#shortlist').textContent.includes('GR-101')";
const idle="document.querySelector('.ns-inputbar')?.dataset.turnActive === 'false'";
async function shot(name,focus){
  if(!output)return;
  if(focus)await run.evaluate(focus);
  const img=await client.send("Page.captureScreenshot",{format:"png"},run.page);
  await writeFile(path.join(output,name),Buffer.from(img.data,"base64"));
}
async function fill(availability,approve){
  const f=latestForm;
  // Browser-native controls and submit button; do not invoke model/runtime methods
  // or write workspace state from this harness.
  const before=await run.evaluate(`(()=>{const card=${f};return [...card.querySelectorAll('select')].map(x=>({required:x.required,options:[...x.options].map(o=>o.value)}))})()`);
  assert.deepEqual(before.map(x=>x.options.filter(Boolean)),[[target],availabilityOptions]);assert.ok(before.every(x=>x.required));
  await run.evaluate(`(()=>{const card=${f};const selections=card.querySelectorAll('select'); selections[0].value=${JSON.stringify(target)}; selections[1].value=${JSON.stringify(availability)};for(const e of selections)e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  if(!approve)await shot("cruse-generated-intake.png","document.querySelector('#agent-app').scrollIntoView({block:'start'})");
  await run.evaluate(`(()=>{(${latestForm}).querySelector('button[type=submit]').click();return true})()`);
  await run.waitFor(reviewVisible,25000,"native Review actions dialog");
  const review=await run.evaluate("Array.from(document.querySelectorAll('dialog[open]')).find(d=>d.textContent.includes('record_demo_intent')).innerText");
  assert.match(review,/Confirm actions/);assert.ok(review.includes(target)&&review.includes(availability));assert.ok(await run.evaluate(noIntent),"Intent changed before confirmation");
  if(approve)await shot("cruse-native-review.png",null);
  await run.evaluate(`(()=>{const d=Array.from(document.querySelectorAll('dialog[open]')).find(d=>d.textContent.includes('record_demo_intent'));const b=[...d.querySelectorAll('button')].find(b=>b.textContent===${JSON.stringify(approve?"Confirm actions":"Cancel")});b.click();return true})()`);
  await run.waitFor(idle,25000,"turn completed after review decision");
  assert.equal(await run.evaluate(reviewVisible),false);
}
try{
 if(output)await mkdir(output,{recursive:true});
 await router.listen(8791);await chrome.start();client=await CdpClient.connect(9232);run=new LinkCallRun(client,key);
 await run.open("http://127.0.0.1:8080/");await run.applySetup("http://127.0.0.1:8791/v1","gpt-5.2");
 await run.evaluate("window.__grinderActivity.setDiagnosticMode(true)");
 await run.turn("Shortlist fictional role GR-101 and help me review a fictional application intent.","decline",60000);
 assert.equal(run.outcome,"ended");assert.ok(await run.evaluate(savedRole));assert.ok(await run.evaluate(noIntent));
 assert.ok(await run.evaluate(`Boolean(${latestForm}?.querySelector('form.ns-w-form'))`),"CRUSE form did not render in chat");

 await fill("March 2027",false);assert.ok(await run.evaluate(noIntent),"Declined review changed workspace");assert.ok(await run.evaluate(savedRole));
 const declined=await run.evaluate("window.__nsweb.trace.events.some(e=>e.kind==='tool'&&e.tool==='website_record_demo_intent'&&e.phase==='end'&&e.resultPreview?.includes('cancelled'))");assert.ok(declined);
 console.log("PASS: native generated form submitted, review displayed selected role/date, Cancel returned cancellation and left intent empty.");
 await run.turn("Please review my fictional application intent again.","decline",60000);assert.equal(run.outcome,"ended");
 await fill("February 2027",true);
 const actual=await run.evaluate("document.querySelector('#intent-result').textContent");assert.match(actual,/GR-101.*February 2027.*Fictional review saved locally/);
 const summary=await run.evaluate("window.__nsweb.trace.events.filter(e=>e.kind==='activity_action_review').map(e=>e.decision)");
 assert.deepEqual(summary.slice(-4),["shown","decline","shown","allow"]);
 const grounded=await run.evaluate("window.__nsweb.trace.events.some(e=>e.kind==='tool'&&e.tool==='website_record_demo_intent'&&e.phase==='end'&&e.resultPreview?.includes('succeeded'))");assert.ok(grounded);
 await shot("cruse-confirmed-chat.png","document.querySelector('#agent-app').scrollIntoView({block:'start'})");
 await shot("cruse-shared-workspace.png","document.querySelector('#workspace').scrollIntoView({block:'start'})");
 await run.finish();const evidence=run.evidence();
 const modelRecords=router.records.filter(r=>r.model);assert.ok(modelRecords.length>0&&modelRecords.every(r=>r.model==="gpt-5.2"));assert.equal(evidence.requests.filter(r=>!["127.0.0.1:8080","127.0.0.1:8791","localhost:8081"].includes(r.host)&&r.authorization).length,0);
 console.log("PASS: actual native CRUSE form and confirm/decline branches, genuine shared workspace receipt, no real application or inference.");
 console.log(JSON.stringify({scripted:true,workspace:actual,reviewEvents:summary,modelRequests:modelRecords.length,toolCalls:router.toolCalls,finalAnswer:evidence.finalAnswer},null,2));
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();await router.close();}
