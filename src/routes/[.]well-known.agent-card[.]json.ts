import { createFileRoute } from "@tanstack/react-router";
import { grindupCard } from "@/lib/grindup";
export const Route=createFileRoute("/.well-known/agent-card.json")({
 server:{handlers:{GET:({request})=>Response.json(grindupCard(new URL(request.url).origin),{headers:{"Cache-Control":"public, max-age=60"}})}}
});
