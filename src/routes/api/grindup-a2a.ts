import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { applicationReceipt,publicRole } from "@/lib/grindup";

const envelope=z.object({jsonrpc:z.literal("2.0"),id:z.union([z.string().max(120),z.number()]),method:z.literal("SendMessage"),params:z.object({message:z.object({messageId:z.string().min(1).max(120),role:z.literal("ROLE_USER"),parts:z.tuple([z.object({mediaType:z.literal("application/json"),data:z.object({skill:z.enum(["search_roles","get_application_schema","submit_application"]),arguments:z.record(z.string(),z.unknown()).default({})}).strict()})])})})});
function database(){
 const url=process.env["SUPABASE_URL"]||import.meta.env["VITE_SUPABASE_URL"];
 const key=process.env["SUPABASE_PUBLISHABLE_KEY"]||import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
 if(!url||!key||key.startsWith("sb_secret_"))throw Error("Public database connection unavailable");
 // No user token or service key. SQL verifies the scoped grant itself.
 return createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","A2A-Version":"1.0"}});
export const Route=createFileRoute("/api/grindup-a2a")({server:{handlers:{POST:async({request})=>{
 let id:string|number|null=null;
 const error=(code:number,message:string,status=200)=>response({jsonrpc:"2.0",id,error:{code,message}},status);
 if(request.headers.get("A2A-Version")!=="1.0")return error(-32600,"A2A-Version 1.0 required",400);
 const reader=request.body?.getReader();if(!reader)return error(-32600,"Missing request",400);
 let raw="",length=0;const dec=new TextDecoder();
 try{while(true){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>4096)return error(-32600,"Request too large",413);raw+=dec.decode(r.value,{stream:true});}raw+=dec.decode();}finally{await reader.cancel().catch(()=>{});}
 try{
  const req=envelope.parse(JSON.parse(raw));id=req.id;const {skill,arguments:args}=req.params.message.parts[0].data;
  const db=database();let data:unknown;
  if(skill==="search_roles"){
   const {q}=z.object({q:z.string().max(80).default("")}).strict().parse(args);
   const r=await db.rpc("grindup_search",{p_query:q});if(r.error)throw Error("Unavailable");data={roles:z.array(publicRole).parse(r.data)};
  }else if(skill==="get_application_schema"){
   const {role_id}=z.object({role_id:z.string().uuid()}).strict().parse(args);
   const r=await db.rpc("grindup_schema",{p_role:role_id});if(r.error||!r.data)return error(-32004,"Role unavailable");
   const role=publicRole.parse(r.data);data={...role,employer_verified:role.employer_reviewed===true,destination:role.employer_reviewed?"Operator-reviewed employer account that published this role":"Employer account that published this role",fields:{name:{required:true,maxLength:120},email:{required:true,maxLength:254},availability:{required:role.require_availability,maxLength:120},statement:{required:role.require_statement,maxLength:1500}},review_url:new URL("/grindup",request.url).href};
  }else{
   z.object({}).strict().parse(args);
   const grant=request.headers.get("Authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];if(!grant)return error(-32001,"Reviewed application grant required",401);
   const r=await db.rpc("grindup_submit",{p_grant:grant});if(r.error)return error(-32001,"Grant invalid, expired, role unavailable or application already exists",409);
   data=applicationReceipt.parse(r.data);
  }
  return response({jsonrpc:"2.0",id,result:{message:{messageId:crypto.randomUUID(),role:"ROLE_AGENT",parts:[{mediaType:"application/json",data}]}}});
 }catch(e){return error(e instanceof z.ZodError?-32602:-32000,"Invalid request or service unavailable");}
}}}});
