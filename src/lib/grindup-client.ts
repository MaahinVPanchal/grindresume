import { z } from "zod";
import { a2aRequest } from "@/lib/grindup";
export async function a2a(skill:string,args:Record<string,unknown>={},grant?:string){
 const req=a2aRequest(skill,args);
 const r=await fetch("/api/grindup-a2a",{method:"POST",headers:{"Content-Type":"application/json","A2A-Version":"1.0",...(grant?{Authorization:"Bearer "+grant}:{})},body:JSON.stringify(req)});
 const body=z.object({jsonrpc:z.literal("2.0"),id:z.string(),result:z.object({message:z.object({role:z.literal("ROLE_AGENT"),parts:z.tuple([z.object({mediaType:z.literal("application/json"),data:z.unknown()})])})})}).safeParse(await r.json());
 if(!r.ok||!body.success||body.data.id!==req.id)throw Error("GrindUp service could not complete this request. No new receipt was confirmed.");
 return body.data.result.message.parts[0].data;
}
