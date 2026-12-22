import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {listActivityEvents,updateActivityEvent,type ActivityEvent} from "@/server/events/store";
import {isActivityEventType} from "@/server/events/types";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function GET(request:NextRequest){
 try{
  const {userId}=await requireSession();
  const filter=request.nextUrl.searchParams.get("type");
  if(filter&&!isActivityEventType(filter))return Response.json({error:"invalid_event_type"},{status:400,headers:{"Cache-Control":"no-store"}});
  const events=await listActivityEvents(userId,300);
  return Response.json({events:filter?events.filter(e=>e.type===filter):events},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return jsonError(e);}
}
export async function PATCH(request:NextRequest){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const body=z.object({eventId:z.string().regex(/^[a-f0-9]{40}$/),read:z.boolean().optional(),saved:z.boolean().optional()}).refine(x=>x.read!==undefined||x.saved!==undefined).parse(await request.json());
  const patch:Partial<Pick<ActivityEvent,"readAt"|"saved">>={};
  if(body.read!==undefined)patch.readAt=body.read?new Date().toISOString():null;
  if(body.saved!==undefined)patch.saved=body.saved;
  const ok=await updateActivityEvent(userId,body.eventId,patch);
  return Response.json({ok},{status:ok?200:404,headers:{"Cache-Control":"no-store"}});
 }catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400,headers:{"Cache-Control":"no-store"}}):jsonError(e);}
}
