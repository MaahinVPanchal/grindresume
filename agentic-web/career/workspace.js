// Shared, tab-only fictional workspace. Human UI and agent tools import this same module.
import {jobs} from "./data.js";
const shortlist=new Set();
let intent=null;
let workspaceVersion=0;
const listeners=new Set();
const role=id=>jobs.find(x=>x.id===id);
export const availabilityOptions=["February 2027","March 2027","Not decided"];
export function readWorkspace(){return {fictional:true,workspaceVersion,savedRoles:[...shortlist].map(id=>({...role(id)})),intent:intent?{...intent}:null,notice:"Only local tab state; no actual application, persistence or message."};}
export function subscribeWorkspace(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
function unchanged(){return {ok:true,...readWorkspace()};}
function changed(){workspaceVersion++;for(const cb of listeners)cb();return unchanged();}
export function saveDemoRole(id){
 if(!role(id))return {ok:false,reason:"Unknown local fixture role ID"};
 if(shortlist.has(id))return unchanged();
 shortlist.add(id);return changed();
}
export function removeDemoRole(id){
 if(!role(id))return {ok:false,reason:"Unknown local fixture role ID"};
 if(!shortlist.has(id))return unchanged();
 shortlist.delete(id);if(intent?.id===id)intent=null;return changed();
}
export function recordDemoIntent(id,availability,expectedWorkspaceVersion){
 // The same version in the immutable review payload must still match at commit.
 // A replay or concurrent shortlist change must never create a second receipt.
 if(!Number.isSafeInteger(expectedWorkspaceVersion)||expectedWorkspaceVersion<0)return {ok:false,reason:"A valid reviewed workspace version is required.",currentWorkspaceVersion:workspaceVersion};
 if(expectedWorkspaceVersion!==workspaceVersion)return {ok:false,reason:"This review is stale. Read the current shortlist and start a new review.",currentWorkspaceVersion:workspaceVersion};
 if(!role(id)||!shortlist.has(id))return {ok:false,reason:"First shortlist an existing fixture role."};
 if(!availabilityOptions.includes(availability))return {ok:false,reason:"Choose one listed simulated availability."};
 if(intent?.id===id&&intent?.availability===availability)return {ok:false,reason:"This exact fictional intent was already saved. No duplicate receipt was created.",existingReceiptId:intent.receiptId,currentWorkspaceVersion:workspaceVersion};
 const receiptId="DEMO-"+crypto.randomUUID().toUpperCase();
 intent={receiptId,id,roleTitle:role(id).title,source:role(id).source,availability,reviewedWorkspaceVersion:expectedWorkspaceVersion,committedWorkspaceVersion:workspaceVersion+1,status:"Fictional review saved locally"};
 return changed();
}
