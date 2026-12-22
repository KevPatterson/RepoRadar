import {requireSession} from "@/server/auth/session";
import {inspectDependencies} from "@/server/dependencies/service";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";export const maxDuration=45;
export async function GET(_request:Request,context:{params:Promise<{repositoryId:string}>}){
 try{
  const {userId}=await requireSession();
  const id=Number((await context.params).repositoryId);
  if(!Number.isSafeInteger(id)||id<=0)return Response.json({error:"invalid_repository_id"},{status:400,headers:{"Cache-Control":"no-store"}});
  return Response.json(await inspectDependencies(userId,id),{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return jsonError(e);}
}
