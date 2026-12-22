import {NextRequest} from "next/server";
import {requireSession} from "@/server/auth/session";
import {getTrackedRepository} from "@/server/repositories/store";
import {getInstallationToken} from "@/server/github/app";
import {githubRequest} from "@/server/github/http";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
const refPattern=/^[A-Za-z0-9._/-]{1,128}$/;
type GitHubCompare={status?:string;ahead_by?:number;behind_by?:number;total_commits?:number;commits?:Array<{sha?:string;html_url?:string;commit?:{message?:string}}>};
function safeGithubUrl(value:string|undefined,fullName:string){
 try{
  const url=new URL(value??"");
  if(url.protocol==="https:"&&url.hostname==="github.com")return url.toString();
 }catch{
  // Se usa la URL del repositorio como fallback.
 }
 return "https://github.com/"+fullName;
}
function safeNumber(value:unknown){return typeof value==="number"&&Number.isFinite(value)?value:0;}
export async function GET(request:NextRequest,context:{params:Promise<{repositoryId:string}>}){
 try{
  const {userId}=await requireSession();
  const id=Number((await context.params).repositoryId);
  const base=request.nextUrl.searchParams.get("base"),head=request.nextUrl.searchParams.get("head");
  if(!Number.isSafeInteger(id)||id<=0||!base||!head||!refPattern.test(base)||!refPattern.test(head)||base.includes("..")||head.includes(".."))return Response.json({error:"invalid_compare_refs"},{status:400,headers:{"Cache-Control":"no-store"}});
  const repo=await getTrackedRepository(userId,id);
  if(!repo)return Response.json({error:"not_found"},{status:404,headers:{"Cache-Control":"no-store"}});
  const token=await getInstallationToken(repo.installationId,"core"),path="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/")+"/compare/"+encodeURIComponent(base)+"..."+encodeURIComponent(head);
  const raw=await githubRequest<GitHubCompare>(path,token);
  // Se devuelve solo la información necesaria para la vista, sin el resto del payload de GitHub.
  const result={
   status:String(raw.status??"unknown").slice(0,40),
   ahead_by:safeNumber(raw.ahead_by),
   behind_by:safeNumber(raw.behind_by),
   total_commits:safeNumber(raw.total_commits),
   commits:(raw.commits??[]).slice(0,50).map(commit=>({
    sha:String(commit.sha??"").slice(0,40),
    html_url:safeGithubUrl(commit.html_url,repo.fullName),
    commit:{message:String(commit.commit?.message??"").slice(0,500)},
   })),
  };
  return Response.json({repository:repo.fullName,base,head,result},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return jsonError(e);}
}
