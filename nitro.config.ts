import { defineNitroConfig } from "nitro/config";

// Exact public agent discovery documents. Production Nitro routes apply these
// even for static assets (the Vite middleware alone was dev-only).
const discovery = [
  "/agent-workspace/agent-manifest.json",
  "/agent-workspace/career_network.network.json",
  "/agent-workspace/links.json",
  "/agent-workspace/agent-mcp.json",
  "/agent-workspace/.well-known/nsdeploy.json",
  "/agent-workspace/.well-known/nsdeploy-agent.json",
  "/agent-workspace/bridge/agent-manifest.json",
  "/.well-known/agent-card.json",
];
export default defineNitroConfig({
  routeRules: { ...Object.fromEntries(discovery.map(route => [route, { headers: {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, HEAD, OPTIONS",
    "x-content-type-options": "nosniff",
  }}])), ...(process.env.GRINDUP_HACKATHON_DEPLOY==="1"?{"/":{redirect:"/agent-workspace/"}}:{}) },
});
