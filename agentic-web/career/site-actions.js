import {getState,search,fit,inbox} from "./data.js";
const noArgs={type:"object",properties:{},additionalProperties:false};
export function registerActions(actions){
 actions.register({name:"get_career_state",description:"Read the public synthetic candidate profile, catalog scope and vetted peer capabilities before giving recommendations.",effect:"read",inputSchema:noArgs,execute:getState});
 actions.register({name:"search_roles",description:"Read fictional local roles filtered by region, including requirements, sponsorship uncertainty and source IDs.",effect:"read",inputSchema:{type:"object",properties:{region:{type:"string",enum:["All","Boston","Bay Area"]}},required:["region"],additionalProperties:false},execute:({region})=>search(region)});
 actions.register({name:"assess_fit",description:"Compare one local fictional role ID from search_roles to the public synthetic profile, showing gaps and unknowns.",effect:"read",inputSchema:{type:"object",properties:{id:{type:"string",enum:["GR-101","GR-102","GR-103"]}},required:["id"],additionalProperties:false},execute:({id})=>fit(id)});
 actions.register({name:"read_inbox_fixture",description:"Read independent public synthetic recruiter message fixture; can be used even when opportunity lookup fails.",effect:"read",inputSchema:noArgs,execute:inbox});
}
