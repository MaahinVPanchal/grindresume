import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve,join } from "node:path";
import { spawnSync } from "node:child_process";

// Dedicated challenge build: host dashboard must set real staging values.
// Existing tracked .env is Lovable's public production connection; refuse it,
// don't modify it or accidentally inherit configured owner/paid provider keys.
const env=process.env;
const fail=(message)=>{console.error("Hackathon build refused: "+message);process.exit(1);};
if(env.GRINDUP_HACKATHON_DEPLOY!=="1")fail("explicit isolated staging build flag required.");
const ref=env.GRINDUP_STAGE_PROJECT_REF;
const stage=env.VITE_SUPABASE_URL;
const key=env.VITE_SUPABASE_PUBLISHABLE_KEY;
if(!ref||!/^[a-z0-9-]+$/.test(ref)||!stage||!key)fail("explicit staging ref, URL and publishable key required.");
if(env.VITE_SUPABASE_PROJECT_ID!==ref||env.SUPABASE_PROJECT_ID!==ref)fail("both project references must match the staging ref.");
if(stage!==`https://${ref}.supabase.co`||env.SUPABASE_URL!==stage||env.SUPABASE_PUBLISHABLE_KEY!==key)fail("server and browser must point to the same explicitly named separate Supabase project.");
function publicKey(k){if(k.startsWith("sb_publishable_"))return true;if(k.startsWith("sb_secret_"))return false;try{return JSON.parse(Buffer.from(k.split(".")[1],"base64url")).role==="anon";}catch{return false;}}
if(!publicKey(key))fail("publishable/anon key required; service keys forbidden.");
const tracked=existsSync(".env")?Object.fromEntries(readFileSync(".env","utf8").split(/\r?\n/).filter(x=>/^[A-Z_]+\s*=/.test(x)).map(x=>{const i=x.indexOf("=");return [x.slice(0,i).trim(),x.slice(i+1).trim().replace(/^['"]|['"]$/g,"")];})):{};
const forbidden=[tracked.VITE_SUPABASE_URL,tracked.SUPABASE_URL,tracked.VITE_SUPABASE_PUBLISHABLE_KEY,tracked.SUPABASE_PUBLISHABLE_KEY].filter(Boolean);
if(forbidden.includes(stage)||forbidden.includes(key)||[tracked.VITE_SUPABASE_PROJECT_ID,tracked.SUPABASE_PROJECT_ID].includes(ref))fail("staging must not reuse tracked production project.");
for(const name of ["SUPABASE_SERVICE_ROLE_KEY","NEBIUS_API_KEY","TAVILY_API_KEY","LOVABLE_API_KEY","OTARI_MASTER_KEY","VITE_SUPABASE_SERVICE_ROLE_KEY","VITE_NEBIUS_API_KEY","VITE_TAVILY_API_KEY","VITE_OTARI_API_KEY"]){if(env[name])fail("server-funded or privileged key not allowed on challenge build: "+name);}
const preset=env.NITRO_PRESET||"vercel";if(!["vercel","node-server"].includes(preset))fail("supported targets: vercel or node-server.");
const r=spawnSync(process.execPath,[resolve("node_modules/vite/bin/vite.js"),"build"],{stdio:"inherit",env:{...env,NITRO_PRESET:preset,VITE_GRINDUP_HACKATHON_DEPLOY:"1"}});
if(r.status!==0)process.exit(r.status||1);
const pub=preset==="vercel"?".vercel/output/static":".output/public";
if(!existsSync(pub))fail("public build output not found.");
function files(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);}
const content=files(pub).filter(f=>/\.(js|mjs|html|json|css)$/i.test(f));
for(const f of content){const s=readFileSync(f,"utf8");if(forbidden.some(v=>s.includes(v)))fail("tracked production endpoint or publishable key in output.");if(/\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{30,}|tk-[A-Za-z0-9_-]{47,}|sb_secret_[A-Za-z0-9_-]{20,})\b|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(s))fail("secret-shaped literal found in public output.");}
if(!content.some(f=>readFileSync(f,"utf8").includes(stage)))fail("staging URL was not baked into public output.");
console.log("Hackathon build validated: separate staging project, no tracked production connection in public bundle.");
