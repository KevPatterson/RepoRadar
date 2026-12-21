import "server-only";
import {getInstallationToken} from "@/server/github/app";
import {githubRequest,GitHubApiError} from "@/server/github/http";
import {listTrackedRepositories} from "@/server/repositories/store";
type Alert={number:number;state:string;html_url?:string;security_advisory?:{summary:string;severity:string};dependency?:{package?:{name?:string};manifest_path?:string}};
async function alertQuery(id:number,scope:"dependabot"|"code_scanning"|"secret_scanning",path:string){try{const token=await getInstallationToken(id,scope);return {available:true,items:await githubRequest<Alert[]>(path,token)};}catch(e){return {available:false,reason:e instanceof GitHubApiError?e.code:"upstream_error",items:[] as Alert[]};}}
async function scopedQuery<T>(id:number,scope:"checks"|"rules",path:string){try{const token=await getInstallationToken(id,scope);return {available:true,data:await githubRequest<T>(path,token)};}catch(e){return {available:false,reason:e instanceof GitHubApiError?e.code:"upstream_error",data:null};}}
export async function getMonitoring(userId:string,requested:string|null){
 const type=["issues","workflows","security","checks","rules"].includes(requested??"")?requested!:"pulls";
 const all=(await listTrackedRepositories(userId)).filter(r=>r.tracking&&!r.disabled).slice(0,10),results:unknown[]=[];
 for(const repo of all){const root="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/");
  if(type==="security"){const [dependabot,codeScanning,secretScanning]=await Promise.all([alertQuery(repo.installationId,"dependabot",root+"/dependabot/alerts?state=open&per_page=50"),alertQuery(repo.installationId,"code_scanning",root+"/code-scanning/alerts?state=open&per_page=50"),alertQuery(repo.installationId,"secret_scanning",root+"/secret-scanning/alerts?state=open&per_page=50")]);results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,dependabot,codeScanning,secretScanning});continue;}
  if(type==="checks"){const result=await scopedQuery<{total_count:number;check_runs:Array<{id:number;name:string;status:string;conclusion:string|null;html_url:string;started_at:string|null;completed_at:string|null}>>(repo.installationId,"checks",root+"/commits/"+encodeURIComponent(repo.defaultBranch)+"/check-runs?per_page=50");results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,...result});continue;}
  if(type==="rules"){const result=await scopedQuery<Array<{id:number;name:string;enforcement:string;source:string;source_type:string;rules:Array<{type:string;parameters?:unknown}>}>>(repo.installationId,"rules",root+"/rulesets?includes_parents=true&per_page=100");results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,...result});continue;}
  try{const token=await getInstallationToken(repo.installationId,"monitoring");
   if(type==="pulls")results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,items:await githubRequest(root+"/pulls?state=all&sort=updated&direction=desc&per_page=30",token)});
   else if(type==="issues"){const rows=await githubRequest<Array<{pull_request?:unknown}>>(root+"/issues?state=all&sort=updated&direction=desc&per_page=30",token);results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,items:rows.filter(x=>!x.pull_request)});}
   else{const runs=await githubRequest<{workflow_runs:unknown[]}>(root+"/actions/runs?per_page=30",token);results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,items:runs.workflow_runs??[]});}
  }catch(e){results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,items:[],available:false,reason:e instanceof GitHubApiError?e.code:"upstream_error"});}
 }
 return {module:type,capturedAt:new Date().toISOString(),repositories:results,coverage:{requested:all.length,returned:results.length,truncated:(await listTrackedRepositories(userId)).length>10}};
}
