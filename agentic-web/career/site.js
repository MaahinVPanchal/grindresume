import { mountActivityPanel } from "./activity-panel.js";
import { boot } from "./runtime/index.js";
const status=document.querySelector("#assistant-status");
try {
 const siteBase=new URL("./",import.meta.url).href;
 const {engine,trace}=await boot("#agent-app",{originUrl:siteBase,sandboxWorkerUrl:new URL("runtime/sandbox-worker.js",siteBase).href});
 window.__grinderActivity=mountActivityPanel({engine,trace});
 status.textContent=engine.mockLLM||engine.publisherFundedLLM||engine.byokKey&&engine.byokKey!=="demo"?"Assistant configured. A successful provider response is shown in Agent Activity.":"Assistant needs your AI provider configuration. Open AI model settings below.";
} catch(error){status.textContent="Assistant could not load. The catalog remains available."; console.error(error);}
