import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {generateSummary} from "@/server/ai/summary";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";export const maxDuration=45;
export async function POST(request:NextRequest){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const input=z.object({repositoryId:z.number().int().positive()}).parse(await request.json());
  return Response.json({summary:await generateSummary(userId,input.repositoryId)},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400,headers:{"Cache-Control":"no-store"}}):jsonError(e);}
}
