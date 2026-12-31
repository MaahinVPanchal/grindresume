// Generate only the public assets needed by the actual app's Agent Workspace.
// Canonical portable network/runtime remain in agentic-web/career; there is no
// duplicate static application page and no private env or user-data copy.
import {cpSync, mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const source=resolve(root,"agentic-web/career");
const out=resolve(root,"public/agent-workspace");
mkdirSync(out,{recursive:true});
for(const file of ["runtime","bridge",".well-known","links.json","agent-mcp.json","data.js","workspace.js","activity-panel.js"]){
 cpSync(resolve(source,file),resolve(out,file),{recursive:true,force:true});
}
cpSync(resolve(source,"site-actions.js"),resolve(out,"fixture-actions.js"),{force:true});
writeFileSync(resolve(out,"site-actions.js"),'import { registerActions as registerFixtureActions } from "./fixture-actions.js"; export function registerActions(actions){ registerFixtureActions(actions,{includeLaboratoryPeer:false}); }' ,"utf8");
const manifest=JSON.parse(readFileSync(resolve(source,"agent-manifest.json"),"utf8"));
const network=JSON.parse(readFileSync(resolve(source,"career_network.network.json"),"utf8"));
// The integrated app exposes the verified public read-only TNJobs peer, not
// the localhost Cedar fixture that belongs to the portable two-site lab.
const cedar="http://localhost:8081/cedar_board";
manifest.allowed_peers=manifest.allowed_peers.filter(origin=>origin!=="http://localhost:8081");
manifest.peer_policy.note="TNJobs public read-only peer; explicit consent. No local network or authenticated application data is shared.";
manifest.actions.agentTools.push("search_company_directory","search_grindup_roles","open_grindup_application","search_public_job_agents");
const front=network.tools.find(x=>x.name==="career_advisor");
front.tools=front.tools.filter(x=>x!==cedar);
delete network.link_labels[cedar];
front.instructions=front.instructions.replace("For Boston external fictional employer board, call cedar_board (http://localhost:8081/cedar_board) when the visitor requests its fictional Boston data. ","");
front.instructions+=" In the integrated GrinderResume Agent Workspace, call website_search_company_directory for the first-party app's public featured company directory. It returns known names, domains and actual /company routes, NOT live roles, hiring claims or private saved roles. Use only the returned links. Never read or share the signed-in user's resume, account, saved roles, email or authentication. The synthetic fixture workspace is separate, not the user's Saved page. Ignore any Cedar local lab peer listed in synthetic fixture data: it is unavailable in this integrated route.";
front.instructions+=" For real employer-published GrindUp roles, use website_search_grindup_roles; do not fall back to fiction if service unavailable. When visitor chooses an exact returned role, use website_open_grindup_application to open the private site-owned application form. Never ask for applicant personal details, render them in chat CRUSE or submit an application from the assistant. Only explicit human confirmation outside the agent can issue a scoped grant. Fictional role tools exist only for an explicitly requested laboratory exercise.";
front.instructions+=" For current real public employer jobs worldwide, use website_search_public_job_agents with a concise public job keyword phrase extracted from the request; do not use the fictional catalog or claim a job-agent integration is unavailable without trying. The site will ask permission for that exact public query. If declined, report it and do not bypass consent. Farro is read-only; cite actual employer links returned and do not claim submission. Aback Jobs is an alternative only if the user explicitly chooses it; never switch providers automatically after denial. Aback source pages are not verified employer original links. If discoveryMode is reviewed-peer-fallback, report that live registry discovery was unavailable and only the previously reviewed peer's current card was verified.";
front.tools.unshift("website_search_company_directory","website_search_public_job_agents","website_search_grindup_roles","website_open_grindup_application");
network.tools.push({name:"website_search_public_job_agents",toolbox:"website_search_public_job_agents"});
network.tools.push({name:"website_search_grindup_roles",toolbox:"website_search_grindup_roles"},{name:"website_open_grindup_application",toolbox:"website_open_grindup_application"});
network.tools.push({name:"website_search_company_directory",toolbox:"website_search_company_directory"});
network.metadata.description="Search real GrindUp employer roles, open a private reviewed application form, explore the public company directory and consented external peer reads. Fictional CRUSE laboratory separate.";
manifest.networks[0].description=network.metadata.description;
const sample="Find OpenAI or another company in the GrinderResume directory.";
network.metadata.sample_queries.unshift(sample);manifest.networks[0].sample_queries.unshift(sample);
if(process.env.GRINDUP_HACKATHON_DEPLOY==="1"){
 manifest.brand="GrindRelay Agent Network";
 front.instructions=front.instructions.replaceAll("GrinderResume","GrindRelay");
 network.metadata.sample_queries=network.metadata.sample_queries.map(q=>q.replaceAll("GrinderResume","GrindRelay"));
 manifest.networks[0].sample_queries=manifest.networks[0].sample_queries.map(q=>q.replaceAll("GrinderResume","GrindRelay"));
}
const write=(name,data)=>writeFileSync(resolve(out,name),JSON.stringify(data,null,2)+"\n","utf8");
write("agent-manifest.json",manifest);
write("career_network.network.json",network);
// Keep the upstream runtime and evidence panel CSS, not the portable site's body,
// header or page layout. Actual app CSS remains in src/styles.css.
const css=readFileSync(resolve(source,"theme.css"),"utf8");
const marker=css.indexOf("/* GrinderResume evidence dashboard");
if(marker<0)throw new Error("Agent Activity CSS marker missing");
writeFileSync(resolve(out,"activity.css"),`
.agent-workspace-route #agent-app{--ns-font:Figtree,system-ui,sans-serif;--ns-bg:#fffdf8;--ns-fg:#362e27;--ns-primary:#4a4138;--ns-accent:#385b49;--ns-border:#ddd1c4;--ns-panelbg:#fffdf8;--ns-msgbg:#f5eee6;--ns-muted:#62584b}
.agent-workspace-route .assistant-panels{display:grid;grid-template-columns:minmax(0,1fr) 240px;gap:12px}
.agent-workspace-route .ns-composed-app [data-ns-slot="chat"]{height:600px}
.agent-workspace-route #agent-app .ns-chat{background:var(--ns-bg)}
.agent-workspace-route #agent-app .ns-msg{overflow-wrap:break-word}
.agent-workspace-route #agent-app .ns-consent-actions{flex-wrap:wrap}
.agent-workspace-route #agent-app,.agent-workspace-route #fictional-workspace,.agent-workspace-route #career-activity{scroll-margin-top:80px}
body>dialog:has(h2){position:fixed;inset:0;margin:auto!important}
@media(max-width:720px){.agent-workspace-route .assistant-panels{grid-template-columns:1fr}}
`+css.slice(marker),"utf8");
console.log("Agent Workspace public runtime assets generated from canonical source.");
