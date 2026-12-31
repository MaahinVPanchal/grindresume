import {test} from "node:test";
import assert from "node:assert/strict";
import {search,fit,inbox,getState} from "../career/data.js";
import {readWorkspace,subscribeWorkspace,saveDemoRole,removeDemoRole,recordDemoIntent} from "../career/workspace.js";
import {registerActions} from "../career/site-actions.js";
import {registerActions as peerBridge} from "../cedar/bridge/bridge-actions.js";
test("local role search is exact and source-backed",()=>{assert.equal(search("Boston").roles.length,2);assert.equal(search("Bay Area").roles.length,1);assert.equal(search("other").roles.length,0);assert.ok(search().roles.every(j=>j.source&&j.observed));});
test("fit is honest about skill gaps, sponsorship and degree",()=>{assert.deepEqual(fit("GR-101").gaps,["PyTorch"]);assert.equal(fit("GR-101").sponsorship,"Unknown");assert.match(fit("GR-103").degreeStatus,/Does not meet/);assert.equal(fit("bogus").ok,false);});
test("independent inbox survives failed role lookup",()=>{assert.equal(fit("bad").ok,false);assert.equal(inbox().events.length,1);assert.match(inbox().source,/no Gmail/);});
test("agent operation and human operation share identical tab state",()=>{const tools=[];registerActions({register:a=>tools.push(a)});const find=n=>tools.find(t=>t.name===n);let updates=0;const un=subscribeWorkspace(()=>updates++);assert.equal(saveDemoRole("GR-101").ok,true);assert.equal(find("save_demo_role").execute({id:"GR-102"}).ok,true);assert.deepEqual(readWorkspace().savedRoles.map(x=>x.id),["GR-101","GR-102"]);assert.equal(find("save_demo_role").execute({id:"bogus"}).ok,false);assert.equal(find("remove_demo_role").execute({id:"GR-101"}).ok,true);assert.equal(updates,3);assert.equal(find("get_career_state").execute().workspace.savedRoles[0].id,"GR-102");removeDemoRole("GR-102");un();});
test("fictional intent refuses missing shortlist or invalid data, and is declared confirmation-required",()=>{const tools=[];registerActions({register:a=>tools.push(a)});const t=tools.find(a=>a.name==="record_demo_intent");assert.equal(t.effect,"irreversible");assert.equal(recordDemoIntent("GR-101","February 2027",readWorkspace().workspaceVersion).ok,false);saveDemoRole("GR-101");assert.equal(recordDemoIntent("GR-101","invalid",readWorkspace().workspaceVersion).ok,false);assert.equal(t.execute({id:"GR-101",availability:"February 2027",expectedWorkspaceVersion:readWorkspace().workspaceVersion}).ok,true);assert.equal(readWorkspace().intent.status,"Fictional review saved locally");removeDemoRole("GR-101");assert.equal(readWorkspace().intent,null);});
test("peer bridge is read-only and scoped; local actions limited to 4 reads, 2 reversible writes and 1 confirmation",()=>{const list=[];registerActions({register:a=>list.push(a)});assert.equal(list.length,7);assert.equal(list.filter(a=>a.effect==="read").length,4);assert.equal(list.filter(a=>a.effect==="write").length,2);const remote=[];peerBridge({register:a=>remote.push(a)});assert.equal(remote.length,1);assert.equal(remote[0].effect,"read");assert.deepEqual(remote[0].callerOrigins,["http://127.0.0.1:8080"]);assert.equal(remote[0].execute({region:"Boston"}).roles.length,2);assert.equal(remote[0].execute({region:"Bay Area"}).roles.length,0);assert.ok(getState().fictional);});
test("review version prevents stale or duplicate intent receipts; human and agent see exact same receipt",()=>{
 const tools=[];registerActions({register:a=>tools.push(a)});const t=tools.find(a=>a.name==="record_demo_intent");
 assert.ok(t.inputSchema.required.includes("expectedWorkspaceVersion"));
 saveDemoRole("GR-101");
 const old=readWorkspace().workspaceVersion;
 // A real workspace change invalidates the previously reviewed version.
 saveDemoRole("GR-102");
 assert.equal(readWorkspace().workspaceVersion,old+1);
 assert.equal(t.execute({id:"GR-101",availability:"February 2027",expectedWorkspaceVersion:old}).ok,false);
 assert.equal(readWorkspace().intent,null);
 const reviewed=readWorkspace().workspaceVersion;
 const saved=t.execute({id:"GR-101",availability:"February 2027",expectedWorkspaceVersion:reviewed});
 assert.equal(saved.ok,true);
 assert.match(saved.intent.receiptId,/^DEMO-[0-9A-F-]{36}$/);
 assert.equal(saved.intent.reviewedWorkspaceVersion,reviewed);
 assert.equal(saved.intent.committedWorkspaceVersion,reviewed+1);
 assert.deepEqual(saved.intent,readWorkspace().intent);
 // Same original payload has become stale; replay cannot mutate state.
 assert.equal(t.execute({id:"GR-101",availability:"February 2027",expectedWorkspaceVersion:reviewed}).ok,false);
 // Even a refreshed version with the same role and availability is duplicate.
 const duplicate=t.execute({id:"GR-101",availability:"February 2027",expectedWorkspaceVersion:reviewed+1});
 assert.equal(duplicate.ok,false);
 assert.equal(duplicate.existingReceiptId,saved.intent.receiptId);
 assert.equal(readWorkspace().workspaceVersion,reviewed+1);
 assert.equal(readWorkspace().intent.receiptId,saved.intent.receiptId);
 removeDemoRole("GR-101");removeDemoRole("GR-102");
});
test("integrated app state excludes the localhost laboratory peer, portable lab keeps it",()=>{
 const app=[],portable=[];registerActions({register:a=>app.push(a)},{includeLaboratoryPeer:false});registerActions({register:a=>portable.push(a)});
 const peers=app.find(a=>a.name==="get_career_state").execute().peers;
 assert.deepEqual(peers.map(p=>p.url),["https://pay.tnjobs.site/tnjobs_pay"]);
 assert.ok(portable.find(a=>a.name==="get_career_state").execute().peers.some(p=>p.url.startsWith("http://localhost:")));
});
