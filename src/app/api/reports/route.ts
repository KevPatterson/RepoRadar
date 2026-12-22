import {NextRequest} from "next/server";
import {z} from "zod";
import {getPublicProjection} from "@/server/community/store";
import {createReport} from "@/server/moderation/store";
import {jsonError} from "@/server/http/responses";
const schema=z.object({targetKind:z.enum(["profile","collection","project"]),targetId:z.string().regex(/^[A-Za-z0-9._-]{1,160}$/),reason:z.enum(["spam","misleading","abusive","privacy","other"]),details:z.string().max(500).optional()});
export const runtime="nodejs";
export async function POST(request:NextRequest){
 try{
  const input=schema.parse(await request.json());
  const kind=input.targetKind==="profile"?"profiles":input.targetKind==="collection"?"collections":"projects";
  if(!(await getPublicProjection(kind,input.targetId)))return Response.json({error:"not_found"},{status:404,headers:{"Cache-Control":"no-store"}});
  // En Vercel x-real-ip lo fija la plataforma; el último valor de x-forwarded-for es el añadido por el proxy.
  const forwarded=request.headers.get("x-forwarded-for")?.split(",").map(v=>v.trim()).filter(Boolean)??[];
  const ip=request.headers.get("x-real-ip")??forwarded.at(-1)??"unknown";
  return Response.json(await createReport(input,ip),{status:202,headers:{"Cache-Control":"no-store"}});
 }catch(e){
  if(e instanceof z.ZodError)return Response.json({error:"invalid_request"},{status:400,headers:{"Cache-Control":"no-store"}});
  if(e instanceof Error&&e.message==="REPORT_RATE_LIMITED")return Response.json({error:"rate_limited"},{status:429,headers:{"Cache-Control":"no-store"}});
  if(e instanceof Error&&e.message==="REPORTING_NOT_CONFIGURED")return Response.json({error:"reporting_not_configured"},{status:503,headers:{"Cache-Control":"no-store"}});
  return jsonError(e);
 }
}
