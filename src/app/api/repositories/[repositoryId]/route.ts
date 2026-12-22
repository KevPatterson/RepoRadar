import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {getTrackedRepository,updateTrackedRepository} from "@/server/repositories/store";
import {jsonError} from "@/server/http/responses";
const eventType=z.enum(["commit","release","tag","pull_request","issue","workflow_run","security_alert","repository_metadata"]);
const schema=z.object({
 tracking:z.boolean().optional(),
 favorite:z.boolean().optional(),
 tags:z.array(z.string().trim().min(1).max(32)).max(20).transform(tags=>[...new Set(tags)]).optional(),
 note:z.string().max(1000).nullable().optional(),
 mutedEventTypes:z.array(eventType).max(8).transform(values=>[...new Set(values)]).optional(),
}).strict();
export const runtime="nodejs";
export async function PATCH(request:NextRequest,context:{params:Promise<{repositoryId:string}>}){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const id=Number((await context.params).repositoryId);
  if(!Number.isSafeInteger(id)||id<=0)return Response.json({error:"invalid_repository_id"},{status:400});
  const patch=schema.parse(await request.json());
  const current=await getTrackedRepository(userId,id);
  if(!current)return Response.json({error:"not_found"},{status:404});
  const updated=await updateTrackedRepository(userId,id,repo=>({...repo,...patch,updatedAt:new Date().toISOString()}));
  return Response.json({repository:updated},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400}):jsonError(e);}
}
