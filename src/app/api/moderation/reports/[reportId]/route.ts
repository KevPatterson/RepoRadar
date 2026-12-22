import {NextRequest} from "next/server";
import {z} from "zod";
import {env} from "@/lib/env";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {profilePath} from "@/server/data/paths";
import {readPrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
import {updateReport} from "@/server/moderation/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
const reportIdPattern=/^[0-9a-f-]{36}$/i;
export async function PATCH(request:NextRequest,context:{params:Promise<{reportId:string}>}){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const profile=await readPrivateJson<UserProfile>(profilePath(userId));
  const allowed=(env.MODERATOR_GITHUB_IDS??"").split(",").map(x=>x.trim()).filter(Boolean);
  if(!profile||!allowed.includes(String(profile.github.id)))return Response.json({error:"forbidden"},{status:403,headers:{"Cache-Control":"no-store"}});
  const {reportId}=await context.params;
  if(!reportIdPattern.test(reportId))return Response.json({error:"not_found"},{status:404,headers:{"Cache-Control":"no-store"}});
  const status=z.object({status:z.enum(["reviewed","dismissed"])}).parse(await request.json()).status;
  const ok=await updateReport(reportId,status);
  return Response.json({ok},{status:ok?200:404,headers:{"Cache-Control":"no-store"}});
 }catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400,headers:{"Cache-Control":"no-store"}}):jsonError(e);}
}
