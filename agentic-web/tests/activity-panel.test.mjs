import test from "node:test";
import assert from "node:assert/strict";
import {evidenceEvent,safeHost} from "../career/activity-panel.js";
test("activity exposes only host and explicit event metadata",()=>{
 assert.equal(safeHost("https://example.com/private?token=secret"),"https://example.com");
 assert.equal(safeHost("https://user:pass@example.com"),"Unknown");
 assert.equal(safeHost("browser://mock"),"Browser mock");
 const e=evidenceEvent({kind:"model_call",phase:"end",status:"ok",model:"provider/model",routerHost:"127.0.0.1:8000",endpoint:"https://example.test/secret?key=secret",durationMs:12,streamChunk:"private",responseText:"secret"});
 assert.equal(e.counter,"modelCalls");assert.doesNotMatch(JSON.stringify(e),/secret|private/);
});
test("consent, dispatch, and grounded website receipt are different evidence",()=>{
 assert.equal(evidenceEvent({kind:"activity_consent",phase:"note",peerOrigin:"pay.tnjobs.site",decision:"allow"}).counter,null);
 assert.equal(evidenceEvent({kind:"remote_fetch",phase:"end",status:"ok",peerOrigin:"pay.tnjobs.site"}).counter,null);
 assert.equal(evidenceEvent({kind:"remote_call",phase:"start",peerOrigin:"pay.tnjobs.site"}).counter,"peerCalls");
 assert.equal(evidenceEvent({kind:"remote_call",phase:"end",status:"ok",peerOrigin:"pay.tnjobs.site"}).counter,"peerReplies");
 const receipt=evidenceEvent({kind:"tool",phase:"end",status:"ok",toolKind:"website",tool:"website_open_jobs",origin:"pay.tnjobs.site",resultPreview:'{"status":"succeeded","result":{"jobs":[{"private":"never show"}' });
 assert.equal(receipt.counter,"receipts");assert.doesNotMatch(JSON.stringify(receipt),/private|never show/);
});
test("a declined or failed remote tool is never a successful receipt",()=>{
 for(const resultPreview of ["The user declined to contact example.com","Skipped example","Error from example",'{"status":"failed"}']){
  const e=evidenceEvent({kind:"tool",phase:"end",status:"ok",toolKind:"remote",tool:"partner",resultPreview});
  assert.equal(e.counter,null);assert.equal(e.tone,"error");
 }
 assert.equal(evidenceEvent({kind:"tool",phase:"end",status:"ok",toolKind:"remote",tool:"partner",resultPreview:"The model says it can fetch"}).counter,null);
 assert.equal(evidenceEvent({kind:"model_call",phase:"update",streamChunk:"private"}),null);
});


test("native CRUSE review and refused or cancelled action cannot count as a saved receipt",()=>{
 const common={kind:"tool",phase:"end",status:"ok",toolKind:"website",tool:"website_record_demo_intent",origin:"127.0.0.1:8080"};
 const cancelled=evidenceEvent({...common,resultPreview:'{"status":"cancelled","message":"Customer declined; nothing was submitted."}'});
 assert.equal(cancelled.label,"Action cancelled");assert.equal(cancelled.counter,null);
 assert.equal(evidenceEvent({...common,resultPreview:'{"status":"succeeded","result":{"ok":false,"reason":"First shortlist"}}'}).counter,null);
 assert.equal(evidenceEvent({...common,resultPreview:'{"status":"unknown"}'}).counter,null);
 assert.equal(evidenceEvent({...common,resultPreview:'{"status":"succeeded","result":{"ok":true}}'}).counter,"receipts");
 const form=evidenceEvent({kind:"presentation_proposal",phase:"note",agent:"career_advisor",presentation:{components:[{kind:"form"}]}});
 assert.equal(form.label,"CRUSE form prepared");assert.equal(form.counter,null);
 const decision=evidenceEvent({kind:"activity_action_review",phase:"note",decision:"decline"});
 assert.equal(decision.label,"Application intent cancelled");assert.equal(decision.counter,null);
});
