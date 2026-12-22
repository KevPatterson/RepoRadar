import {NextRequest} from "next/server";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {listUserInstallations,listInstallationRepositories} from "@/server/github/installations";
import {linkInstallationToUser} from "@/server/github/install-index";
import {listTrackedRepositories,saveTrackedRepository} from "@/server/repositories/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function GET(){
 try{
  const {userId}=await requireSession();
  const [installations,tracked]=await Promise.all([listUserInstallations(userId),listTrackedRepositories(userId)]);
  await Promise.all(installations.map(item=>linkInstallationToUser(item.id,userId)));
  const available=await Promise.all(installations.slice(0,20).map(async installation=>{
   try{
    return {installation,repositories:await listInstallationRepositories(userId,installation.id)};
   }catch(error){
    return {installation,repositories:[],unavailable:error instanceof Error?error.message:"upstream_error"};
   }
  }));
  return Response.json({installations,available,tracked},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return jsonError(e);}
}
export async function POST(request:NextRequest){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const body=await request.json().catch(()=>({})) as {repositoryId?:unknown;installationId?:unknown};
  const repositoryId=typeof body.repositoryId==="number"?body.repositoryId:NaN;
  const installationId=typeof body.installationId==="number"?body.installationId:NaN;
  if(!Number.isSafeInteger(repositoryId)||repositoryId<=0||!Number.isSafeInteger(installationId)||installationId<=0)return Response.json({error:"invalid_request"},{status:400,headers:{"Cache-Control":"no-store"}});
  const installations=await listUserInstallations(userId);
  if(!installations.some(item=>item.id===installationId))return Response.json({error:"installation_not_authorized"},{status:403,headers:{"Cache-Control":"no-store"}});
  const repos=await listInstallationRepositories(userId,installationId);
  const repo=repos.find(item=>item.id===repositoryId);
  if(!repo)return Response.json({error:"repository_not_authorized"},{status:403,headers:{"Cache-Control":"no-store"}});
  await linkInstallationToUser(installationId,userId);
  return Response.json({repository:await saveTrackedRepository(repo,userId,installationId)},{status:201,headers:{"Cache-Control":"no-store"}});
 }catch(e){return jsonError(e);}
}
