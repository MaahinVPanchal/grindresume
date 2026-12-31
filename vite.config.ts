// @lovable.dev/vite-tanstack-config already includes the standard TanStack,
// React, Tailwind, Vite and Nitro plugins. Keep those single-sourced.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import type { Plugin } from "vite";

execFileSync(process.execPath, [resolve("scripts/sync-agentic-runtime.mjs")], { stdio: "inherit" });

// CORS is required for the published public discovery files only. Do not
// change CORS for the app route, its APIs, authentication or private data.
const publicAgentFile = /^\/agent-workspace\/(?:agent-manifest\.json|career_network\.network\.json|links\.json|agent-mcp\.json|\.well-known\/nsdeploy(?:-agent)?\.json|bridge\/agent-manifest\.json)$/;
function agentDiscoveryCors(): Plugin {
  return {
    name: "agent-discovery-public-cors",
    configureServer(server) {
      server.middlewares.use((req,res,next) => {
        const pathname=(req.url||"").split("?")[0]||"";
        if (publicAgentFile.test(pathname) && ["GET","HEAD","OPTIONS"].includes(req.method||"")) {
          res.setHeader("Access-Control-Allow-Origin","*");
          if(req.method==="OPTIONS"){
            res.setHeader("Access-Control-Allow-Methods","GET, HEAD, OPTIONS");
            res.statusCode=204;res.end();return;
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  vite: { cacheDir: process.env["GRINDUP_LOCAL_TEST"]==="1" ? ".vite-grindup-local-test" : ".vite-agent-workspace" },
  plugins: [agentDiscoveryCors()],
  tanstackStart: {
    // Redirect the bundled server entry to the existing SSR error wrapper.
    server: { entry: "server" },
  },
});
