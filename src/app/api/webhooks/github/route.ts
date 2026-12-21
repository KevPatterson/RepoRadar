import {processGitHubWebhook} from "@/server/webhooks/github";
export const runtime="nodejs";
export const maxDuration=30;
export async function POST(request:Request){const raw=new Uint8Array(await request.arrayBuffer());const result=await processGitHubWebhook(raw,request.headers.get("x-hub-signature-256"),request.headers.get("x-github-event"),request.headers.get("x-github-delivery"));return Response.json(result.body,{status:result.status});}
