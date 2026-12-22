import {NextRequest} from "next/server";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {listTrackedRepositories} from "@/server/repositories/store";
import {syncRepository} from "@/server/sync/service";
import {GitHubApiError} from "@/server/github/http";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
function safeCode(error:unknown){
 if(error instanceof GitHubApiError)return error.code;
 if(error instanceof Error){
  if(error.message==="REPOSITORY_NOT_FOUND"||error.message==="REPOSITORY_NOT_TRACKED")return error.message.toLowerCase();
  if(error.message==="GITHUB_NOT_CONNECTED"||error.message==="GITHUB_REAUTH_REQUIRED")return error.message.toLowerCase();
 }
 return "error";
}
export async function POST(request:NextRequest){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const body=await request.json().catch(()=>({})) as {repositoryId?:unknown};
  const all=await listTrackedRepositories(userId);
  let targets;
  if(body.repositoryId!==undefined){
   if(typeof body.repositoryId!=="number"||!Number.isSafeInteger(body.repositoryId)||body.repositoryId<=0)return Response.json({error:"invalid_repository_id"},{status:400,headers:{"Cache-Control":"no-store"}});
   const repo=all.find(r=>r.repositoryId===body.repositoryId);
   if(!repo)return Response.json({error:"not_found"},{status:404,headers:{"Cache-Control":"no-store"}});
   if(!repo.tracking||repo.disabled)return Response.json({error:"repository_not_tracked"},{status:409,headers:{"Cache-Control":"no-store"}});
   targets=[repo];
  }else{
   targets=all.filter(r=>r.tracking&&!r.disabled).slice(0,10);
  }
  const results=[];
  for(const repo of targets){
   try{
    await syncRepository(userId,repo.repositoryId);
    results.push({repositoryId:repo.repositoryId,status:"success"});
   }catch(e){
    results.push({repositoryId:repo.repositoryId,status:safeCode(e)});
   }
  }
  return Response.json({results},{headers:{"Cache-Control":"no-store"}});
 }catch(e){return jsonError(e);}
}
