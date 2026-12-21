import "server-only";
import {getInstallationToken} from "@/server/github/app";
import {githubRequest,GitHubApiError} from "@/server/github/http";
import {listTrackedRepositories} from "@/server/repositories/store";
type Alert={number:number;state:string;html_url?:string;security_advisory?:{summary:string;severity:string};dependency?:{package?:{name?:string};manifest_path?:string}};
async function alertQuery(id:number,scope:"dependabot"|"code_scanning"|"secret_scanning",path:string){
 try{const token=await getInstallationToken(id,scope);return {available:true,items:await githubRequest<Alert[]>(path,token)};}
 catch(e){return {available:false,reason:e instanceof GitHubApiError?e.code:"upstream_error",items:[] as Alert[]};}
}
export async function getMonitoring(userId:string,requested:string|null){
 const type=requested==="issues"||requested==="workflows"||requested==="security"?requested:"pulls";
 const all=(await listTrackedRepositories(userId)).filter(repo=>repo.tracking&&!repo.disabled).slice(0,10);const results:unknown[]=[];
 for(const repo of all){const root="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/");
  try{
   if(type==="security"){
    const [dependabot,codeScanning,secretScanning]=await Promise.all([
     alertQuery(repo.installationId,"dependabot",root+"/dependabot/alerts?state=open&per_page=50"),
     alertQuery(repo.installationId,"code_scanning",root+"/code-scanning/alerts?state=open&per_page=50"),
     alertQuery(repo.installationId,"secret_scanning",root+"/secret-scanning/alerts?state=open&per_page=50")]);
    results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,dependabot,codeScanning,secretScanning});
   }else{
    const token=await getInstallationToken(repo.installationId,"monitoring");
    if(type==="pulls")results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,items:await githubRequest(root+"/pulls?state=all&sort=updated&direction=desc&per_page=30",token)});
    else if(type==="issues"){const rows=await githubRequest<Array<{pull_request?:unknown}>>(root+"/issues?state=all&sort=updated&direction=desc&per_page=30",token);results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,items:rows.filter(x=>!x.pull_request)});}
    else{const runs=await githubRequest<{workflow_runs:unknown[]}>(root+"/actions/runs?per_page=30",token);results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,items:runs.workflow_runs??[]});}
   }
  }catch(e){const reason=e instanceof GitHubApiError?e.code:"upstream_error";if(type==="security"){const u={available:false,reason,items:[]};results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,dependabot:u,codeScanning:u,secretScanning:u});}else results.push({repositoryId:repo.repositoryId,fullName:repo.fullName,items:[],available:false,reason});}
 }
 return {module:type,capturedAt:new Date().toISOString(),repositories:results,coverage:{requested:all.length,returned:results.length,truncated:(await listTrackedRepositories(userId)).length>10}};
}
