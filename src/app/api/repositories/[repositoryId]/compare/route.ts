import {NextRequest} from "next/server";
import {requireSession} from "@/server/auth/session";
import {getTrackedRepository} from "@/server/repositories/store";
import {getInstallationToken} from "@/server/github/app";
import {githubRequest} from "@/server/github/http";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
const refPattern=/^[A-Za-z0-9._/-]{1,128}$/;
export async function GET(request:NextRequest,context:{params:Promise<{repositoryId:string}>}){try{
 const {userId}=await requireSession();const id=Number((await context.params).repositoryId);const base=request.nextUrl.searchParams.get("base"),head=request.nextUrl.searchParams.get("head");
 if(!Number.isSafeInteger(id)||id<=0||!base||!head||!refPattern.test(base)||!refPattern.test(head)||base.includes("..")||head.includes(".."))return Response.json({error:"invalid_compare_refs"},{status:400});
 const repo=await getTrackedRepository(userId,id);if(!repo)return Response.json({error:"not_found"},{status:404});
 const token=await getInstallationToken(repo.installationId,"core"),path="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/")+"/compare/"+encodeURIComponent(base)+"..."+encodeURIComponent(head);
 const result=await githubRequest(path,token);return Response.json({repository:repo.fullName,base,head,result},{headers:{"Cache-Control":"private, no-store"}});
}catch(e){return jsonError(e);}}
