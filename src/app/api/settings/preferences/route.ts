import {NextRequest} from "next/server";
import {z} from "zod";
import {env} from "@/lib/env";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {getUserPreferences,preferencesPatchSchema,updateUserPreferences} from "@/server/users/preferences";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function GET(){
 try{
  const {userId}=await requireSession();
  return Response.json({preferences:await getUserPreferences(userId),aiAvailable:env.AI_SUMMARIES_ENABLED&&Boolean(env.AI_BASE_URL&&env.AI_API_KEY&&env.AI_MODEL)},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return jsonError(e);}
}
export async function PUT(request:NextRequest){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const patch=preferencesPatchSchema.parse(await request.json());
  return Response.json({preferences:await updateUserPreferences(userId,patch)},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400}):jsonError(e);}
}
