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
    const marker="\n\nCRUSE interaction: ";
    const ix=this.lastUser.lastIndexOf(marker), interaction=ix>=0?JSON.parse(this.lastUser.slice(ix+marker.length)):null;
    if(!receipts.length)return call("website_get_career_state");
    const state=receipts[0];assert.equal(state.status,"succeeded");assert.ok(state.result.workspace);
    if(interaction){
      const values=interaction.values;assert.equal(interaction.kind,"form");
      const ver=/^demo-intent-form-v(\d+)$/.exec(interaction.componentId);assert.ok(ver);
      const expectedWorkspaceVersion=Number(ver[1]);
      assert.ok(availabilityOptions.includes(values.availability));
      if(receipts.length===1){
        if(state.result.workspace.workspaceVersion!==expectedWorkspaceVersion||!state.result.workspace.savedRoles.some(x=>x.id===values.id))return {text:"This review draft is stale. Your shortlist changed after the form was generated. Nothing was submitted. Please start a fresh review."};
        return call("website_record_demo_intent",{id:values.id,availability:values.availability,expectedWorkspaceVersion});
      }
      const last=receipts.at(-1);
      if(last.status==="cancelled")return {text:"Cancelled. Nothing was submitted, and your fictional intent is unchanged."};
      assert.equal(last.status,"succeeded");
      if(last.result.ok===false)return {text:last.result.reason+(last.result.existingReceiptId?` Existing local receipt: ${last.result.existingReceiptId}.`:"")};
      assert.equal(last.result.ok,true);assert.equal(last.result.intent.availability,values.availability);
      assert.equal(last.result.intent.reviewedWorkspaceVersion,expectedWorkspaceVersion);
      assert.match(last.result.intent.receiptId,/^DEMO-[0-9A-F-]{36}$/);
      return {text:`Fictional intent saved locally: ${last.result.intent.roleTitle} (${last.result.intent.id}), ${last.result.intent.availability}. Local demo receipt: ${last.result.intent.receiptId}. Reviewed workspace v${last.result.intent.reviewedWorkspaceVersion}; saved v${last.result.intent.committedWorkspaceVersion}. No real application was sent. The same receipt appears in your normal workspace.`};
    }
    let workspace=state.result.workspace;
    const shouldSave=this.lastUser.includes("Shortlist");
    if(shouldSave&&receipts.length===1){
      assert.ok(state.result.coverage.roles.some(x=>x.id===target));return call("website_save_demo_role",{id:target});
    }
    if(shouldSave){assert.equal(receipts[1].status,"succeeded");assert.equal(receipts[1].result.ok,true);workspace=receipts[1].result;}
    const priorForm=receipts.some(r=>r.status==="accepted"&&r.componentIds?.some(id=>id.startsWith("demo-intent-form-v")));
    if(priorForm)return {text:"Here is your interactive fictional application-intent form. Select a shortlisted role and availability, then review. Nothing is sent outside this tab."};
    assert.ok(workspace.savedRoles.length);
    return call("render_cruse",{presentation:{version:1,components:[{kind:"form",id:"demo-intent-form-v"+workspace.workspaceVersion,title:"Fictional application intent",description:"Workspace version "+workspace.workspaceVersion+". Choose a shortlisted role and simulated availability. No real application will be sent.",schema:{type:"object",properties:{
      id:{type:"string",title:"Shortlisted role",enum:workspace.savedRoles.map(x=>x.id),"x-ui":{enumLabels:workspace.savedRoles.map(x=>x.id+" | "+x.title)}},
      availability:{type:"string",title:"Simulated availability",enum:availabilityOptions}
    },required:["id","availability"]},submitLabel:"Review fictional intent"}]}});
  }
}
const key="sk-test-not-a-real-key", profile=await mkdtemp(path.join(os.tmpdir(),"career-cruse-"));
const router=new IntentRouter(key,"",0,100),chrome=new ChromeLauncher(edge,9232,profile,path.join(profile,"edge.log"));
let client,run;
const latestForm="Array.from(document.querySelectorAll('#agent-app [data-component-id^=demo-intent-form-v]')).at(-1)";
const noIntent="document.querySelector('#intent-result').textContent.includes('No fictional intent recorded')";
const reviewVisible="Boolean(Array.from(document.querySelectorAll('dialog[open]')).find(d=>d.textContent.includes('record_demo_intent')))";
const savedRole="document.querySelector('#shortlist').textContent.includes('GR-101')";
const idle="document.querySelector('.ns-inputbar')?.dataset.turnActive === 'false'";
const intentText="document.querySelector('#intent-result').textContent";
const receiptText="document.querySelector('#intent-receipt').textContent";
const chatScroll="document.querySelector('#agent-app').scrollIntoView({block:'start'})";
async function shot(name,focus){
  if(!output)return;
  if(focus)await run.evaluate(focus);
  const img=await client.send("Page.captureScreenshot",{format:"png"},run.page);
  await writeFile(path.join(output,name),Buffer.from(img.data,"base64"));
}
async function fill(availability,{approve=false,stale=false,roles=[target],captureForm=false,captureReview=false}={}){
  const f=latestForm;
  const before=await run.evaluate(`(()=>{const card=${f};return {component:card.dataset.componentId,fields:[...card.querySelectorAll('select')].map(x=>({required:x.required,options:[...x.options].map(o=>o.value)}))}})()`);
  assert.deepEqual(before.fields.map(x=>x.options.filter(Boolean)),[roles,availabilityOptions]);assert.ok(before.fields.every(x=>x.required));
  const expectedVersion=Number(before.component.match(/-v(\d+)$/)[1]);
  const priorIntent=await run.evaluate(intentText), priorReceipt=await run.evaluate(receiptText);
  await run.evaluate(`(()=>{const card=${f};const selections=card.querySelectorAll('select'); selections[0].value=${JSON.stringify(target)}; selections[1].value=${JSON.stringify(availability)};for(const e of selections)e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  if(captureForm)await shot("cruse-generated-intake.png",chatScroll);
  await run.evaluate(`(()=>{(${latestForm}).querySelector('button[type=submit]').click();return true})()`);
  if(stale){
    await run.waitFor("Array.from(document.querySelectorAll('.ns-msg.bot')).some(e=>e.textContent.includes('This review draft is stale'))",25000,"stale draft was refused");
    await run.waitFor(idle,25000,"stale turn finished");
    assert.equal(await run.evaluate(reviewVisible),false);
    assert.equal(await run.evaluate(intentText),priorIntent);assert.equal(await run.evaluate(receiptText),priorReceipt);
    await shot("cruse-stale-draft.png",chatScroll);
    return;
  }
  await run.waitFor(reviewVisible,25000,"native Review actions dialog");
  const review=await run.evaluate("Array.from(document.querySelectorAll('dialog[open]')).find(d=>d.textContent.includes('record_demo_intent')).innerText");
  assert.match(review,/Confirm actions/);assert.ok(review.includes(target)&&review.includes(availability));
  assert.ok(review.includes('"expectedWorkspaceVersion": '+expectedVersion));
  assert.ok(review.includes("http://127.0.0.1:8080")&&review.includes("irreversible"));
  assert.equal(await run.evaluate(intentText),priorIntent,"Intent changed before confirmation");
  assert.equal(await run.evaluate(receiptText),priorReceipt,"Receipt changed before confirmation");
  if(captureReview)await shot("cruse-native-review.png",null);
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
 await fill("March 2027",{captureForm:true});assert.ok(await run.evaluate(noIntent));assert.ok(await run.evaluate(savedRole));
 const declined=await run.evaluate("window.__nsweb.trace.events.some(e=>e.kind==='tool'&&e.tool==='website_record_demo_intent'&&e.phase==='end'&&e.resultPreview?.includes('cancelled'))");assert.ok(declined);
 console.log("PASS: native review exact role/date/version; Cancel left intent empty.");
 await run.turn("Please review my fictional application intent again.","decline",60000);assert.equal(run.outcome,"ended");
 // A real human-side catalog button changes the shared state after the form was shown.
 await run.evaluate("Array.from(document.querySelectorAll('#roles article')).find(a=>a.textContent.includes('GR-102')).querySelector('button:last-child').click()");
 assert.ok(await run.evaluate("document.querySelector('#shortlist').textContent.includes('GR-102')"));
 await fill("March 2027",{stale:true});assert.ok(await run.evaluate(noIntent));
 console.log("PASS: stale form refused after a normal human catalog button changed the shared workspace.");
 await run.turn("Please review my fictional application intent again, using the current shortlist.","decline",60000);assert.equal(run.outcome,"ended");
 await fill("February 2027",{approve:true,roles:[target,"GR-102"],captureReview:true});
 const actual=await run.evaluate(intentText);assert.match(actual,/GR-101.*February 2027.*Fictional review saved locally/);
 const receipt=await run.evaluate(receiptText);const id=receipt.match(/DEMO-[0-9A-F-]{36}/)?.[0];assert.ok(id);
 assert.match(receipt,/Reviewed v2 to saved v3/);
 const summary=await run.evaluate("window.__nsweb.trace.events.filter(e=>e.kind==='activity_action_review').map(e=>e.decision)");
 assert.deepEqual(summary.slice(-4),["shown","decline","shown","allow"]);
 const grounded=await run.evaluate("window.__nsweb.trace.events.some(e=>e.kind==='tool'&&e.tool==='website_record_demo_intent'&&e.phase==='end'&&e.resultPreview?.includes('succeeded'))");assert.ok(grounded);
 await shot("cruse-confirmed-chat.png",chatScroll);
 await shot("cruse-shared-workspace.png","document.querySelector('#workspace').scrollIntoView({block:'start'})");
 // Repeat the exact role/date against the fresh version; even approved, the
 // action itself refuses the duplicate and the original receipt stays identical.
 await run.turn("Please review the same fictional application intent again.","decline",60000);assert.equal(run.outcome,"ended");
 await fill("February 2027",{approve:true,roles:[target,"GR-102"]});
 assert.equal(await run.evaluate(receiptText),receipt);
 assert.equal(await run.evaluate(intentText),actual);
 assert.ok(await run.evaluate("Array.from(document.querySelectorAll('.ns-msg.bot')).some(e=>e.textContent.includes('No duplicate receipt was created'))"));
 await shot("cruse-repeat-rejected.png",chatScroll);
 console.log("PASS: duplicate approved review refused by shared action; original receipt unchanged.");
 await run.finish();const evidence=run.evidence();
 const modelRecords=router.records.filter(r=>r.model);assert.ok(modelRecords.length>0&&modelRecords.every(r=>r.model==="gpt-5.2"));assert.equal(evidence.requests.filter(r=>!["127.0.0.1:8080","127.0.0.1:8791","localhost:8081"].includes(r.host)&&r.authorization).length,0);
 console.log("PASS: actual native CRUSE review + cancellation + stale rejection + approved unique receipt + duplicate refusal, zero external application or inference.");
 console.log(JSON.stringify({scripted:true,workspace:actual,receipt,reviewEvents:await run.evaluate("window.__nsweb.trace.events.filter(e=>e.kind==='activity_action_review').map(e=>e.decision)"),modelRequests:modelRecords.length,toolCalls:router.toolCalls,finalAnswer:evidence.finalAnswer},null,2));
}finally{if(run)await run.close();if(client)client.close();await chrome.stop();await router.close();}
