import assert from "node:assert/strict";
import {mkdtemp,writeFile,mkdir} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
const ref=process.argv[2],output=process.argv[3]||"agentic-web/docs/evidence",origin="http://127.0.0.1:8083",gateway="http://127.0.0.1:55555";
const localClient=await (await fetch(origin+"/src/integrations/supabase/client.ts")).text();assert.ok(localClient.includes(gateway),"Refusing non-test app backend");
assert.equal((await fetch(gateway+"/auth/v1/health")).status,200);
const suffix=Date.now().toString(),password="Synthetic-local-test-only-2026!";
async function signup(label){
 const email=label+"-"+suffix+"@example.invalid";
 const r=await fetch(gateway+"/auth/v1/signup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
 const d=await r.json();assert.ok(r.ok&&d.access_token&&d.user?.id,"Disposable local signup failed: HTTP "+r.status);return {email,token:d.access_token,id:d.user.id};
}
async function rest(user,endpoint,method="GET",body){
 const r=await fetch(gateway+"/rest/v1/"+endpoint,{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+user.token,Prefer:"return=representation"},...(body?{body:JSON.stringify(body)}:{})});
 assert.ok(r.ok,"Local REST "+endpoint+" failed HTTP "+r.status);return r.status===204?null:r.json();
}
const employer=await signup("test-employer"),applicant=await signup("test-applicant"),unrelated=await signup("test-unrelated");
const roleId=crypto.randomUUID(),roleTitle="TEST Software Research Intern";
const created=await rest(employer,"grindup_roles","POST",{id:roleId,company:"TEST local employer",title:roleTitle,location:"TEST location",description:"Isolated authentication and protocol fixture, not a real employer or job",require_availability:true,require_statement:true});
assert.equal(created[0].id,roleId);
const imp=n=>import(pathToFileURL(path.resolve(ref,"tests/linking/chrome",n)).href);
const {MockRouter}=await imp("mock_router.mjs"),{ChromeLauncher}=await imp("chrome_launcher.mjs"),{CdpClient}=await imp("cdp_client.mjs"),{LinkCallRun}=await imp("link_call_run.mjs");
class TestRouter extends MockRouter{
 chat(record,body){this.user=JSON.parse(body).messages.filter(x=>x.role==="user").at(-1)?.content||"";return super.chat(record,body);}
 decide(_role,_tools,results,record){
  const call=(tool,args={})=>{assert.ok(record.tools.includes(tool),"Missing capability "+tool);return {tool,args};};
  const receipts=results.map(JSON.parse);
  if(this.user.includes("open the private application")){
   if(!receipts.length)return call("website_open_grindup_application",{role_id:roleId});
   const last=receipts.at(-1);assert.equal(last.result.ok,true);assert.equal(last.result.role.id,roleId);assert.ok(!("answers" in last.result));return {text:"Opened the real site-owned private application form for the explicitly selected local TEST fixture. No application submitted."};
  }
  if(!receipts.length)return call("website_search_grindup_roles",{q:"TEST Software Research Intern"});
  const last=receipts.at(-1);assert.equal(last.result.ok,true);assert.ok(last.result.roles.some(r=>r.id===roleId));return {text:"Found the TEST Software Research Intern in the isolated employer database. Select it if you want to open the private form."};
 }
}
const key="sk-test-not-a-real-key",profile=await mkdtemp(path.join(os.tmpdir(),"grindup-authenticated-"));
const router=new TestRouter(key,"",0,100),chrome=new ChromeLauncher("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",9236,profile,path.join(profile,"edge.log"));
let client,run;
async function shot(name,expression){if(expression)await run.evaluate(expression);const img=await client.send("Page.captureScreenshot",{format:"png"},run.page);await writeFile(path.join(output,name),Buffer.from(img.data,"base64"));}
try{
 await mkdir(output,{recursive:true});await router.listen(8792);await chrome.start();client=await CdpClient.connect(9236);run=new LinkCallRun(client,key);await run.open(origin+"/agent-workspace");
 await run.waitFor("document.querySelector('#assistant-status')?.textContent.includes('Agent runtime ready')||document.querySelector('#assistant-status')?.textContent.includes('Assistant could not start')",45000,"actual app/runtime ready");
 console.log("Runtime status: "+await run.evaluate("document.querySelector('#assistant-status').textContent"));
 assert.ok(await run.evaluate("document.querySelector('#assistant-status').textContent.includes('Agent runtime ready')"));
 // Real auth API on disposable GoTrue, using the same browser Supabase client.
 await run.evaluate("(()=>{void (async()=>{try{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.auth.signInWithPassword("+JSON.stringify({email:applicant.email,password})+");window.__grindupLocalAuthTest=Boolean(r.data.session&&r.data.user?.id==="+JSON.stringify(applicant.id)+")?'ok':'failed';}catch{window.__grindupLocalAuthTest='failed';}})();return true})()");
 await run.waitFor("window.__grindupLocalAuthTest==='ok'||window.__grindupLocalAuthTest==='failed'",20000,"local browser sign-in");
 assert.equal(await run.evaluate("window.__grindupLocalAuthTest"),"ok","Browser auth failed");
 console.log("Actual local applicant session established.");
 await run.applySetup("http://127.0.0.1:8792/v1","gpt-5.2");await run.evaluate("window.__grinderActivity.setDiagnosticMode(true)");
 await run.turn("Find the test software research internship in GrindUp.","decline",60000);
 assert.equal(run.outcome,"ended");
 await run.turn("Yes, open the private application for the test role.","decline",60000);
 assert.equal(run.outcome,"ended");
 await run.waitFor("Boolean(document.querySelector('[data-grindup-private-form] form'))",15000,"private authenticated form mounted");
 await shot("grindup-auth-form-local-test.png","document.querySelector('[data-grindup-private-form]').scrollIntoView({block:'center'})");
 const values=["TEST Applicant","test-applicant@example.invalid","TEST February 2027","TEST isolated fixture; no actual application"];
 await run.evaluate("(()=>{const a=document.querySelectorAll('[data-grindup-private-form] input,[data-grindup-private-form] textarea');const v="+JSON.stringify(values)+";for(let i=0;i<a.length;i++){const proto=a[i].tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(a[i],v[i]);a[i].dispatchEvent(new Event('input',{bubbles:true}));}return true})()");
 await run.evaluate("document.querySelector('[data-grindup-private-form] form button').click()");
 await run.waitFor("document.querySelector('[data-grindup-private-form]').innerText.includes('Confirm data sent to')",10000,"exact review");
 assert.equal((await rest(employer,"grindup_applications?role_id=eq."+roleId)).length,0);
 await shot("grindup-auth-reviewed-local-test.png","document.querySelector('[data-grindup-private-form]').scrollIntoView({block:'center'})");
 await run.evaluate("Array.from(document.querySelectorAll('[data-grindup-private-form] button')).find(b=>b.innerText==='Confirm and submit via A2A').click()");
 await run.waitFor("Boolean(document.querySelector('[data-grindup-receipt]'))||Boolean(document.querySelector('[data-grindup-private-form] [role=alert]'))",30000,"actual application receipt");
 const visible=await run.evaluate("document.querySelector('[data-grindup-private-form]').innerText");assert.match(visible,/Employer inbox received your application/,visible);
 const inbox=await rest(employer,"grindup_applications?role_id=eq."+roleId),own=await rest(applicant,"grindup_applications?role_id=eq."+roleId),other=await rest(unrelated,"grindup_applications?role_id=eq."+roleId);
 assert.equal(inbox.length,1);assert.equal(own[0].id,inbox[0].id);assert.equal(other.length,0);assert.equal(inbox[0].answers.statement,values[3]);assert.ok(visible.includes(inbox[0].id));
 assert.ok(!JSON.stringify(router.records).includes(values[1])&&!JSON.stringify(router.records).includes(values[3]),"Private data in model traffic");
 await shot("grindup-auth-receipt-local-test.png","document.querySelector('[data-grindup-private-form]').scrollIntoView({block:'center'})");
 console.log(JSON.stringify({pass:true,scriptedModel:true,actualGoTrue:true,actualPostgREST:true,actualA2A:true,testFixtureOnly:true,roleId,receiptId:inbox[0].id,employerInbox:1,applicantInbox:1,unrelatedInbox:0,privateDataExcludedFromModel:true},null,2));
}catch(e){if(run){console.log("Local diagnostic:",await run.evaluate("document.body.innerText.slice(0,1200)").catch(()=>null));console.log("Console diagnostics:",run.console.map(x=>String(x.text||x.message||"")).slice(-8));}throw e;}finally{if(run)await run.close();if(client)client.close();await chrome.stop();await router.close();}
