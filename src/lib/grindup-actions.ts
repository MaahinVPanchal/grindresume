import { z } from "zod";
import { a2a } from "@/lib/grindup-client";
import { publicRole, type PublicRole } from "@/lib/grindup";

const roleId=z.string().uuid();
const keywords=z.string().trim().max(80).regex(/^[\p{L}\p{N} .+#&(),/-]*$/u).refine(q=>!/(https?:|www\.|\d{7,}|\b(email|phone|password|resume|résumé|cv|address)\b)/i.test(q));
export function grindupActions(openPrivateForm:(role:PublicRole)=>void){
 let found=new Set<string>();
 return [
 {name:"search_grindup_roles",effect:"read",description:"Find real, opt-in employer-published GrindUp roles via the first-party A2A search_roles skill. Query is job keywords only, never personal information. Empty means browse. No fictional fallback.",inputSchema:{type:"object",properties:{q:{type:"string",maxLength:80}},required:["q"],additionalProperties:false},execute:async({q}:{q:string})=>{
  try{const query=keywords.parse(q);const result=z.object({roles:z.array(publicRole).max(20)}).parse(await a2a("search_roles",{q:query}));found=new Set(result.roles.map(r=>r.id));return {ok:true,source:"GrindUp A2A search_roles",roles:result.roles,notice:"Operator-reviewed employer-published roles only. No application submitted."};}
  catch{found.clear();return {ok:false,reason:"GrindUp's public role service is unavailable or query invalid. Do not invent roles.",roles:[]};}
 }},
 {name:"open_grindup_application",effect:"write",description:"When the visitor selects a real GrindUp role returned by search_grindup_roles, read its current A2A get_application_schema and open the private first-party review form beside chat. Opens UI only; no application data is sent. The user must sign in, enter answers and confirm outside chat. Never ask for personal details in chat.",inputSchema:{type:"object",properties:{role_id:{type:"string",minLength:36,maxLength:36,description:"Exact UUID returned by search_grindup_roles"}},required:["role_id"],additionalProperties:false},execute:async({role_id}:{role_id:string})=>{
  try{const id=roleId.parse(role_id);if(!found.has(id))return {ok:false,reason:"First search the real GrindUp catalog and let the visitor choose a returned role."};const role=publicRole.parse(await a2a("get_application_schema",{role_id:id}));if(role.id!==id)throw Error("Schema mismatch");openPrivateForm(role);return {ok:true,source:"GrindUp A2A get_application_schema",role:{id:role.id,title:role.title,company:role.company,version:role.version},fields:{name:"required",email:"required",availability:role.require_availability?"required":"optional",statement:role.require_statement?"required":"optional"},notice:"Site-owned private form opened. No application submitted; visitor review and authentication required."};}
  catch{return {ok:false,reason:"Current employer schema unavailable. No form or application created."};}
 }}
 ] as const;
}
