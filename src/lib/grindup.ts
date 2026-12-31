import { z } from "zod";
export const publicRole = z.object({id:z.string().uuid(),company:z.string(),title:z.string(),location:z.string(),description:z.string().optional(),version:z.number().int(),require_availability:z.boolean(),require_statement:z.boolean(),employer_reviewed:z.boolean().optional()});
export type PublicRole = z.infer<typeof publicRole>;
export const applicationReceipt=z.object({receipt_id:z.string().uuid(),role_id:z.string().uuid(),company:z.string(),title:z.string(),submitted_at:z.string(),status:z.literal("received"),replay:z.boolean()});
export const issuedGrant=z.object({grant:z.string().regex(/^[0-9a-f]{64}$/),expires_in_seconds:z.number(),role_id:z.string().uuid()});
export const applicationAnswers=z.object({name:z.string().trim().min(1).max(120),email:z.string().trim().email().max(254),availability:z.string().trim().max(120),statement:z.string().trim().max(1500)}).strict();
export function a2aRequest(skill:string,args:Record<string,unknown>={}){
 return {jsonrpc:"2.0",id:crypto.randomUUID(),method:"SendMessage",params:{message:{messageId:crypto.randomUUID(),role:"ROLE_USER",parts:[{mediaType:"application/json",data:{skill,arguments:args}}]}}};
}
export function grindupCard(origin:string){
 return {name:"GrindUp Employer Applications",description:"Public roles posted by opt-in, operator-reviewed employer accounts. Search and schema are public; a signed-in applicant must review their exact application on GrindUp and authorize a short-lived, single-payload grant before submission. No third-party job application is supported.",version:"1.0.0",provider:{organization:"GrinderResume",url:origin},documentationUrl:origin+"/grindup",supportedInterfaces:[{url:origin+"/api/grindup-a2a",protocolBinding:"JSONRPC",protocolVersion:"1.0"}],capabilities:{streaming:false,pushNotifications:false,extendedAgentCard:false},defaultInputModes:["application/json"],defaultOutputModes:["application/json"],securitySchemes:{applicationGrant:{httpAuthSecurityScheme:{scheme:"bearer",description:"Required only for submit_application. Obtain the one-time, five-minute scoped grant out of band from the reviewed applicant UI. Never use an account session token."}}},skills:[
  {id:"search_roles",name:"Search employer roles",description:"Read public roles from opted-in publishers; arguments: q (keywords).",tags:["jobs","search"]},
  {id:"get_application_schema",name:"Read application schema",description:"Read exact employer role/version and allowed fields; arguments: role_id (UUID). No personal data.",tags:["jobs","schema","read"]},
  {id:"submit_application",name:"Submit reviewed application",description:"Requires Authorization Bearer scoped grant issued only after applicant review. No arguments or applicant data accepted here. Returns actual persistent receipt from the employer-owned inbox.",tags:["application","write","consent"],securityRequirements:[{schemes:{applicationGrant:{list:[]}}}]}
 ]};
}
