import {NextRequest} from "next/server";
import {z} from "zod";
import {getPublicProjection} from "@/server/community/store";
import {createReport} from "@/server/moderation/store";
const schema=z.object({targetKind:z.enum(["profile","collection","project"]),targetId:z.string(),reason:z.enum(["spam","misleading","abusive","privacy","other"]),details:z.string().max(500).optional()});
export const runtime="nodejs";
export async function POST(request:NextRequest){try{const input=schema.parse(await request.json());const kind=input.targetKind==="profile"?"profiles":input.targetKind==="collection"?"collections":"projects";if(!(await getPublicProjection(kind,input.targetId)))return Response.json({error:"not_found"},{status:404});const forwarded=request.headers.get("x-forwarded-for")?.split(",").map(v=>v.trim()).filter(Boolean)??[];const ip=request.headers.get("x-real-ip")??forwarded.at(-1)??"unknown";return Response.json(await createReport(input,ip),{status:202});}catch(e){if(e instanceof z.ZodError)return Response.json({error:"invalid_request"},{status:400});if(e instanceof Error&&e.message==="REPORT_RATE_LIMITED")return Response.json({error:"rate_limited"},{status:429});return Response.json({error:"report_failed"},{status:500});}}
