import {processGitHubWebhook} from "@/server/webhooks/github";
export const runtime="nodejs";
export const maxDuration=30;
const MAX_BODY_BYTES=5*1024*1024;
export async function POST(request:Request){
 const declared=Number(request.headers.get("content-length")??"0");
 if(Number.isFinite(declared)&&declared>MAX_BODY_BYTES)return Response.json({error:"payload_too_large"},{status:413,headers:{"Cache-Control":"no-store"}});
 const raw=new Uint8Array(await request.arrayBuffer());
 if(raw.byteLength>MAX_BODY_BYTES)return Response.json({error:"payload_too_large"},{status:413,headers:{"Cache-Control":"no-store"}});
 const result=await processGitHubWebhook(raw,request.headers.get("x-hub-signature-256"),request.headers.get("x-github-event"),request.headers.get("x-github-delivery"));
 return Response.json(result.body,{status:result.status,headers:{"Cache-Control":"no-store"}});
}
