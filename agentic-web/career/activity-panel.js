// Consume the upstream TraceBus without changing its runner or copying raw traces.
// Only render an allowlist of event metadata. Never expose args, prompts, headers,
// credentials, URL paths/queries, receipt bodies, or arbitrary error messages.
export function safeHost(value) {
  try {
    const raw=String(value||""); if(raw==="browser://mock")return "Browser mock";
    const url=new URL(raw.includes("://")?raw:"https://"+raw);
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return "Unknown";
    return raw.includes("://")?url.origin:url.host;
  } catch {return value==="browser://mock"?"Browser mock":"Unknown";}
}
function safeId(value){
  const s=String(value||"");
  if(!s||s.length>120||! /^[a-zA-Z0-9_.:/-]+$/.test(s)||/(^|[/:])(?:sk-|tk-|eyJ)/.test(s))return "Unknown";
  return s;
}
function safeCount(value){return typeof value==="number"&&Number.isFinite(value)&&value>=0?value:null;}
function duration(ev){const n=safeCount(ev.durationMs);return n===null?"":n<1000?Math.round(n)+" ms":(n/1000).toFixed(1)+" s";}
function receiptStatus(ev){
  const raw=typeof ev.resultPreview==="string"?ev.resultPreview:"";
  if(ev.status==="error"||/^(Error|Skipped|The user declined)/i.test(raw))return "failed";
  if(/"status"\s*:\s*"cancelled"/.test(raw))return "cancelled";
  if(/"ok"\s*:\s*false/.test(raw))return "failed";
  if(/"status"\s*:\s*"succeeded"/.test(raw))return "receipt";
  if(/"status"\s*:\s*"(failed|error|denied|rejected|unknown)"/.test(raw))return "failed";
  return "returned";
}
export function evidenceEvent(ev){
  if(!ev||!ev.kind||ev.phase==="update")return null;
  const start=ev.phase==="start",end=ev.phase==="end",fail=end&&ev.status!=="ok";
  const origin=safeHost(ev.origin),peer=safeHost(ev.peerOrigin);
  const row=(label,detail,tone="neutral",counter=null)=>({label,detail,tone,counter,wall:safeCount(ev.wall),duration:duration(ev)});
  if(ev.kind==="run")return start?row("Visitor turn started","New browser agent execution"):end?row(fail?"Turn stopped":"Turn ended",fail?"No completed reply":"See peer and receipt evidence below",fail?"error":"complete"):null;
  if(ev.kind==="agent")return start?row("Agent started · "+safeId(ev.agent),origin+" / "+safeId(ev.network),"running"):null;
  if(ev.kind==="model_call"&&start)return row("Model request · "+safeId(ev.model),safeHost(ev.routerHost),"running");
  if(ev.kind==="model_call"&&end)return row(fail?"Model request failed":"Model response received",safeId(ev.respModel||ev.model)+" · "+safeHost(ev.routerHost)+(safeCount(ev.httpStatus)!==null?" · HTTP "+ev.httpStatus:""),fail?"error":"complete",fail?"modelFailures":"modelCalls");
  if(ev.kind==="activity_consent"&&ev.phase==="note"){
    const labels={shown:"Consent requested",allow:"Consent allowed",always:"Consent allowed (remembered)",decline:"Consent declined",error:"Consent interrupted"};
    if(!labels[ev.decision])return null;
    return row(labels[ev.decision],peer,["allow","always"].includes(ev.decision)?"complete":ev.decision==="shown"?"pending":"error");
  }
  if(ev.kind==="activity_action_review"&&ev.phase==="note"){
    const labels={shown:"Review dialog opened",allow:"Application intent confirmed",decline:"Application intent cancelled",error:"Review interrupted"};
    if(!labels[ev.decision])return null;
    return row(labels[ev.decision],"Fictional local action only",ev.decision==="shown"?"pending":ev.decision==="allow"?"complete":"neutral");
  }
  if(ev.kind==="presentation_proposal"&&ev.phase==="note"&&ev.agent==="career_advisor"&&ev.presentation?.components?.some(c=>c.kind==="form"))return row("CRUSE form prepared","Native interactive intake, not an application","complete");
  if(ev.kind==="remote_fetch")return start?row("Loading peer network",peer,"running"):end?row(fail?"Peer load failed":"Peer network loaded",peer+" / "+safeId(ev.network),fail?"error":"complete"):null;
  if(ev.kind==="remote_call")return start?row("External agent executing",peer+" / "+safeId(ev.network)+" · runs in this browser","running","peerCalls"):end?row(fail?"External agent failed":"External agent returned a reply",peer+" / "+safeId(ev.network),fail?"error":"complete",fail?null:"peerReplies"):null;
  if(ev.kind==="tool"&&end){
    const name=safeId(ev.tool),kind=safeId(ev.toolKind),rs=receiptStatus(ev);
    const reality=kind==="website"&&rs==="receipt";
    return row(rs==="cancelled"?"Action cancelled":rs==="failed"?"Tool did not complete":reality?"Grounded website receipt":"Tool returned output",name+" · "+origin+" · "+(reality?"status: succeeded":rs==="cancelled"?"no action submitted":rs==="failed"?"not a successful receipt":"no website receipt asserted"),rs==="failed"?"error":reality?"complete":"neutral",reality?"receipts":null);
  }
  if(ev.kind==="composition_limit")return row("Delegation skipped","Runtime peer or composition limit reached","error");
  return null;
}
export function mountActivityPanel({engine,trace,root=document.querySelector("#career-activity")}){
  if(!root)return null;
  const byok=root.querySelector("[data-activity-byok]"), log=root.querySelector("[data-activity-log]"), totals=root.querySelector("[data-activity-totals]");
  const peerBox=root.querySelector("[data-activity-peer]"); let peers=new Map();
  let rows=[],counts={modelCalls:0,modelFailures:0,peerCalls:0,peerReplies:0,receipts:0}, lastModel=null, diagnostic=false, turnCount=0;
  function element(tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;}
  function render(){
    const configured=Boolean(engine.byokKey&&engine.byokKey!=="demo"),router=engine.top?.llm?.baseUrl||engine.routerOverride, model=engine.modelOverride||engine.callerModel?.();
    const mode=diagnostic?"Scripted diagnostic — no real model inference":(engine.mockLLM||lastModel?.mock)?"Mock response — no real model inference":engine.publisherFundedLLM?"Publisher-funded provider":configured?"BYOK configured":"No BYOK key configured";
    const last=lastModel;
    // A completed request is evidence of a router response, not proof of the identity
    // of an arbitrary self-hosted provider. The runtime's own mock marker is respected.
    const state=last?(last.status==="ok"?(diagnostic||last.mock?"Scripted response received":"Provider response received"): "Last provider request failed"):(configured?"Configured · request not yet tested":"No request observed");
    byok.replaceChildren(element("span",mode,"activity-kicker"),element("strong",state,"activity-provider-status"));
    const dl=element("dl","","activity-facts");
    for(const [k,v] of [["Router",safeHost(router)],["Model",safeId(last?.respModel||model)],["Last response",last?duration(last)||"Duration unavailable":"Not observed"]]){dl.append(element("dt",k),element("dd",v))}
    byok.append(dl,element("small","No credential shown. Your provider may charge for real inference. Configuration alone is not a successful connection."));
    totals.replaceChildren();
    for(const [label,value] of [["Model replies",counts.modelCalls],["Peer dispatches",counts.peerCalls],["Peer replies",counts.peerReplies],["Website receipts",counts.receipts]]){const c=element("div","","activity-counter");c.append(element("strong",String(value)),element("small",label));totals.append(c);}
    peerBox.replaceChildren();
    for(const [host,p] of peers){const line=element("div","","activity-peer-line");line.append(element("strong",host));for(const [label,tone] of Object.values(p))line.append(element("span",label,"activity-badge "+tone));peerBox.append(line);}
    if(!peers.size)peerBox.append(element("small","No external peer dispatched yet."));
    log.replaceChildren();
    if(!rows.length){log.append(element("li","No observed activity yet. Send a message to see actual model calls and agent receipts.","activity-empty"));return;}
    for(const r of rows.slice(-14).reverse()){
      const li=element("li","","activity-row "+r.tone),txt=element("div","");txt.append(element("strong",r.label),element("small",r.detail));
      const timing=element("small",[r.wall?new Date(r.wall).toLocaleTimeString():"",r.duration].filter(Boolean).join(" · "),"activity-time");li.append(txt,timing);log.append(li);
    }
  }
  function accept(ev){
    if(ev.kind==="run"&&ev.phase==="start"){turnCount++;rows=[];peers=new Map();counts={modelCalls:0,modelFailures:0,peerCalls:0,peerReplies:0,receipts:0};}
    if(ev.kind==="model_call"&&ev.phase==="end")lastModel=ev;
    const peerHost=safeHost(ev.peerOrigin);
    if(["activity_consent","remote_fetch","remote_call"].includes(ev.kind)&&peerHost!=="Unknown"){
      const p=peers.get(peerHost)||{};
      if(ev.kind==="activity_consent"){const labels={shown:["Consent requested","pending"],allow:["Consent allowed",""],always:["Consent remembered",""],decline:["Consent declined","error"],error:["Consent interrupted","error"]};if(labels[ev.decision])p.consent=labels[ev.decision];}
      if(ev.kind==="remote_fetch"&&ev.phase==="end")p.loaded=ev.status==="ok"?["Network loaded",""]:["Load failed","error"];
      if(ev.kind==="remote_call"&&ev.phase==="start")p.call=["Agent running","pending"];
      if(ev.kind==="remote_call"&&ev.phase==="end")p.call=ev.status==="ok"?["Agent returned",""]:["Agent failed","error"];
      peers.set(peerHost,p);
    }
    if(ev.kind==="tool"&&ev.phase==="end"&&ev.toolKind==="website"&&receiptStatus(ev)==="receipt"){
      const host=safeHost(ev.origin);if(peers.has(host))peers.get(host).receipt=["Website receipt succeeded",""];
    }
    const r=evidenceEvent(ev);if(!r)return;
    rows.push(r);if(r.counter)counts[r.counter]++;render();
  }
  // Playback only allowed metadata from events already observed by this tab.
  for(const e of trace.events||[])accept(e);
  const listener=e=>accept(e.detail);trace.addEventListener("event",listener);
  const previousConsent=engine.onConsent;
  const previousReview=engine.onActionConfirm;
  if(typeof previousReview==="function"){
    engine.onActionConfirm=async items=>{
      // Report only the native local fictional intent review, never arguments.
      const isIntent=Array.isArray(items)&&items.some(i=>(i.action==="record_demo_intent"||String(i.action||"").endsWith("#record_demo_intent")));
      if(isIntent)trace.note("activity_action_review",{decision:"shown"});
      try{
        const choice=await previousReview(items);
        if(isIntent)trace.note("activity_action_review",{decision:choice===true?"allow":"decline"});
        return choice;
      }catch(error){if(isIntent)trace.note("activity_action_review",{decision:"error"});throw error;}
    };
  }
  if(typeof previousConsent==="function"){
    engine.onConsent=async info=>{
      trace.note("activity_consent",{peerOrigin:safeHost(info.peerOrigin),decision:"shown"});
      try{
        const decision=await previousConsent(info);
        trace.note("activity_consent",{peerOrigin:safeHost(info.peerOrigin),decision:["allow","always","decline"].includes(decision)?decision:"decline"});
        return decision;
      }catch(error){trace.note("activity_consent",{peerOrigin:safeHost(info.peerOrigin),decision:"error"});throw error;}
    };
  }
  root.querySelector("[data-activity-settings]").addEventListener("click",()=>{
    const el=document.querySelector("#agent-app .ns-settings");if(!el)return;el.open=true;el.scrollIntoView({behavior:"smooth",block:"center"});el.querySelector("summary")?.focus();
  });
  render();
  return {setDiagnosticMode(value=true){diagnostic=Boolean(value);root.closest(".assistant")?.classList.toggle("activity-diagnostic",diagnostic);render();},dispose(){trace.removeEventListener("event",listener);engine.onConsent=previousConsent;engine.onActionConfirm=previousReview;},summary(){return {...counts,turnCount,scripted:diagnostic};}};
}
