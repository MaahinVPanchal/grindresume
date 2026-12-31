import {getState,search,fit,inbox,jobs} from "./data.js";
import {readWorkspace,saveDemoRole,removeDemoRole,recordDemoIntent,availabilityOptions} from "./workspace.js";
const noArgs={type:"object",properties:{},additionalProperties:false};
const idSchema={type:"string",enum:jobs.map(j=>j.id)};
const roleInput={type:"object",properties:{id:idSchema},required:["id"],additionalProperties:false};
export function registerActions(actions){
 actions.register({name:"get_career_state",description:"Read the public synthetic candidate profile, catalog scope and vetted peer capabilities before giving recommendations.",effect:"read",inputSchema:noArgs,execute:()=>({...getState(),workspace:readWorkspace()})});
 actions.register({name:"search_roles",description:"Read fictional local roles filtered by region, including requirements, sponsorship uncertainty and source IDs.",effect:"read",inputSchema:{type:"object",properties:{region:{type:"string",enum:["All","Boston","Bay Area"]}},required:["region"],additionalProperties:false},execute:({region})=>search(region)});
 actions.register({name:"assess_fit",description:"Compare one local fictional role ID from search_roles to the public synthetic profile, showing gaps and unknowns.",effect:"read",inputSchema:roleInput,execute:({id})=>fit(id)});
 actions.register({name:"read_inbox_fixture",description:"Read independent public synthetic recruiter message fixture; can be used even when opportunity lookup fails.",effect:"read",inputSchema:noArgs,execute:inbox});
 actions.register({name:"save_demo_role",description:"Shortlist an exact local fictional role ID only when the visitor explicitly requests it; updates their visible tab-local workspace. Can undo with remove.",effect:"write",inputSchema:roleInput,execute:({id})=>saveDemoRole(id)});
 actions.register({name:"remove_demo_role",description:"Remove a shortlisted local fictional role only if the visitor requests it; removes its fictional intent too.",effect:"write",inputSchema:roleInput,execute:({id})=>removeDemoRole(id)});
 actions.register({name:"record_demo_intent",description:"After visitor requests recording a fictional intent and supplies explicit simulated availability, review and confirm one shortlisted role. This invokes runtime confirmation. Never sends an application.",effect:"irreversible",inputSchema:{type:"object",properties:{id:idSchema,availability:{type:"string",enum:availabilityOptions}},required:["id","availability"],additionalProperties:false},execute:({id,availability})=>recordDemoIntent(id,availability)});
}
