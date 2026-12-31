// Shared, tab-only fictional workspace. Human UI and agent tools import this same module.
import {jobs} from "./data.js";
const shortlist=new Set();
let intent=null;
const listeners=new Set();
const role=id=>jobs.find(x=>x.id===id);
export const availabilityOptions=["February 2027","March 2027","Not decided"];
export function readWorkspace(){return {fictional:true,savedRoles:[...shortlist].map(id=>({...role(id)})),intent:intent?{...intent}:null,notice:"Only local tab state; no actual application, persistence or message."};}
export function subscribeWorkspace(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
function changed(){for(const cb of listeners)cb();return {ok:true,...readWorkspace()};}
export function saveDemoRole(id){if(!role(id))return {ok:false,reason:"Unknown local fixture role ID"};shortlist.add(id);return changed();}
export function removeDemoRole(id){if(!role(id))return {ok:false,reason:"Unknown local fixture role ID"};shortlist.delete(id);if(intent?.id===id)intent=null;return changed();}
export function recordDemoIntent(id,availability){if(!role(id)||!shortlist.has(id))return {ok:false,reason:"First shortlist an existing fixture role."};if(!availabilityOptions.includes(availability))return {ok:false,reason:"Choose one listed simulated availability."};intent={id,roleTitle:role(id).title,availability,status:"Fictional review saved locally"};return changed();}
