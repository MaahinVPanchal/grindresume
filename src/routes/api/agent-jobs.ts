import { createFileRoute } from "@tanstack/react-router";
import { jobSearchInput, searchPublicA2AJobs, readAbackJobDetails, PublicAgentLookupError } from "@/lib/public-a2a-jobs.server";

// Per-instance load shedding. The public host also needs edge rate limiting; this is not a distributed quota.
let inFlight=0,windowStarted=Date.now(),windowCalls=0;
const failure = (message:string,status:number) => Response.json({error:message},{status,headers:{"Cache-Control":"no-store"}});
export const Route = createFileRoute("/api/agent-jobs")({
 server:{handlers:{POST:async({request})=>{
  // Public, bounded read: no authentication, private session, agent URL, or key
  // accepted; same-origin browser interaction only.
  if(request.headers.has("Authorization"))return failure("Public search does not accept credentials.",400);
  if(request.headers.get("Origin")!==new URL(request.url).origin)return failure("Same-origin request required.",403);
  if(!request.headers.get("Content-Type")?.startsWith("application/json"))return failure("JSON required.",415);
  const reader=request.body?.getReader();if(!reader)return failure("Job keywords required.",400);
  let body="",n=0;const decoder=new TextDecoder();
  try{while(true){const chunk=await reader.read();if(chunk.done)break;n+=chunk.value.length;if(n>1024)return failure("Request too large.",413);body+=decoder.decode(chunk.value,{stream:true});}body+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
  let query:unknown,provider:"farro"|"aback"="farro",detailId:string|undefined;
  try{const data=JSON.parse(body);if(!data||typeof data!=="object"||Array.isArray(data))throw Error();
   if(Object.keys(data).length===1&&typeof data.detailId==="string"&&/^[a-z0-9]{1,32}$/i.test(data.detailId)){detailId=data.detailId;}
   else{if(Object.keys(data).some(k=>k!=="query"&&k!=="provider"))throw Error();if(data.provider!==undefined&&data.provider!=="farro"&&data.provider!=="aback")throw Error();provider=data.provider??"farro";query=data.query;}
  }catch{return failure("Provide job keywords or a public listing ID only.",400);}
  if(!detailId&&!jobSearchInput.safeParse(query).success)return failure("Use 2–80 characters of job keywords, not a resume or personal details.",400);
  if(Date.now()-windowStarted>=60000){windowStarted=Date.now();windowCalls=0;}
  if(inFlight>=2||windowCalls>=12)return Response.json({error:"Public lookup is busy; retry later."},{status:429,headers:{"Cache-Control":"no-store","Retry-After":"60"}});
  inFlight++;windowCalls++;
  try{return Response.json(detailId?await readAbackJobDetails(detailId):await searchPublicA2AJobs(query,provider),{headers:{"Cache-Control":"no-store"}});}catch(e){const diagnostic=e instanceof PublicAgentLookupError?{phase:e.phase,kind:e.kind,upstreamStatus:e.upstreamStatus}:{phase:"unknown",kind:"unexpected"};console.warn("Public A2A search failed",diagnostic);return Response.json({error:"Public agent search could not complete. No application was submitted.",diagnostic},{status:502,headers:{"Cache-Control":"no-store"}});}finally{inFlight--;}
 }}}
});
