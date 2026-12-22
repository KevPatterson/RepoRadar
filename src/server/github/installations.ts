import "server-only";
import {env} from "@/lib/env";
import {GitHubApiError,githubRequest} from "@/server/github/http";
import {getUserAccessToken} from "@/server/github/connections";
import type {GitHubRepositorySnapshot} from "@/server/repositories/store";

export type GitHubInstallation={
 id:number;
 app_id?:number;
 app_slug?:string;
 target_type?:string;
 repository_selection?:string;
 permissions?:Record<string,string>;
 events?:string[];
 account:{id?:number;login:string;avatar_url?:string;type?:string};
};

type InstallationListResponse={total_count:number;installations:GitHubInstallation[]};
type InstallationRepositoryResponse={total_count:number;repositories:GitHubRepositorySnapshot[]};

const MAX_PAGES=10;

async function paginated<T>(accessToken:string,path:string,extract:(page:T)=>unknown[],count:(page:T)=>number){
 const items:unknown[]=[];
 for(let page=1;page<=MAX_PAGES;page++){
  const separator=path.includes("?")?"&":"?";
  const result=await githubRequest<T>(path+separator+"per_page=100&page="+page,accessToken);
  const batch=extract(result);
  items.push(...batch);
  if(batch.length<100||items.length>=count(result))break;
 }
 return items;
}

export async function listUserInstallations(userId:string):Promise<GitHubInstallation[]>{
 const token=await getUserAccessToken(userId);
 const items=await paginated<InstallationListResponse>(
  token,
  "/user/installations",
  page=>page.installations??[],
  page=>page.total_count??0,
 );
 const installations=items as GitHubInstallation[];
 const appId=env.GITHUB_APP_ID?.trim();
 return installations.filter(item=>{
  if(!item||!Number.isSafeInteger(item.id))return false;
  if(appId&&item.app_id!==undefined&&String(item.app_id)!==appId)return false;
  return true;
 });
}

export async function listInstallationRepositories(userId:string,installationId:number):Promise<GitHubRepositorySnapshot[]>{
 if(!Number.isSafeInteger(installationId)||installationId<=0)throw new GitHubApiError("not_found",404);
 const installations=await listUserInstallations(userId);
 if(!installations.some(item=>item.id===installationId))throw new GitHubApiError("forbidden",403);
 const token=await getUserAccessToken(userId);
 const items=await paginated<InstallationRepositoryResponse>(
  token,
  "/user/installations/"+installationId+"/repositories",
  page=>page.repositories??[],
  page=>page.total_count??0,
 );
 return (items as GitHubRepositorySnapshot[]).filter(repo=>repo&&Number.isSafeInteger(repo.id)&&typeof repo.full_name==="string");
}
