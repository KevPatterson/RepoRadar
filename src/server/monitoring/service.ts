import "server-only";
import {getInstallationToken,type Scope} from "@/server/github/app";
import {githubRequest,GitHubApiError} from "@/server/github/http";
import {listTrackedRepositories,type TrackedRepository} from "@/server/repositories/store";

type Alert={
 number:number;
 state:string;
 html_url?:string;
 security_advisory?:{summary:string;severity:string};
 dependency?:{package?:{name?:string};manifest_path?:string};
 secret_type?:string;
 secret_type_display_name?:string;
 rule?:{description?:string;severity?:string};
};

type Failure={available:false;reason:string};
type Success<T>=T&{available:true;reason:null};

function reasonOf(error:unknown){
 return error instanceof GitHubApiError?error.code:"upstream_error";
}

async function alertQuery(installationId:number,scope:Scope,path:string):Promise<Success<{items:Alert[]}>|Failure>{
 try{
  const token=await getInstallationToken(installationId,scope);
  return {available:true,reason:null,items:await githubRequest<Alert[]>(path,token)};
 }catch(error){
  return {available:false,reason:reasonOf(error)};
 }
}

async function scopedQuery<T>(installationId:number,scope:Scope,path:string):Promise<Success<{data:T}>|Failure>{
 try{
  const token=await getInstallationToken(installationId,scope);
  return {available:true,reason:null,data:await githubRequest<T>(path,token)};
 }catch(error){
  return {available:false,reason:reasonOf(error)};
 }
}

export type MonitoringType="pulls"|"issues"|"workflows"|"security"|"checks"|"rules";

async function inspectRepository(repo:TrackedRepository,type:MonitoringType){
 const root="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/");
 const base={repositoryId:repo.repositoryId,fullName:repo.fullName};
 if(type==="security"){
  const [dependabot,codeScanning,secretScanning]=await Promise.all([
   alertQuery(repo.installationId,"dependabot",root+"/dependabot/alerts?state=open&per_page=50"),
   alertQuery(repo.installationId,"code_scanning",root+"/code-scanning/alerts?state=open&per_page=50"),
   alertQuery(repo.installationId,"secret_scanning",root+"/secret-scanning/alerts?state=open&per_page=50"),
  ]);
  return {...base,dependabot,codeScanning,secretScanning};
 }
 if(type==="checks"){
  const result=await scopedQuery<{total_count:number;check_runs:Array<{id:number;name:string;status:string;conclusion:string|null;html_url:string;started_at:string|null;completed_at:string|null}>}>(
   repo.installationId,
   "checks",
   root+"/commits/"+encodeURIComponent(repo.defaultBranch)+"/check-runs?per_page=50",
  );
  return {...base,...result};
 }
 if(type==="rules"){
  const result=await scopedQuery<Array<{id:number;name:string;enforcement:string;source:string;source_type:string;rules:Array<{type:string;parameters?:unknown}>}>>(
   repo.installationId,
   "rules",
   root+"/rulesets?includes_parents=true&per_page=100",
  );
  return {...base,...result};
 }
 const scope:Scope=type==="pulls"?"pulls":type==="issues"?"issues":"workflows";
 try{
  const token=await getInstallationToken(repo.installationId,scope);
  if(type==="pulls"){
   return {...base,available:true,reason:null,items:await githubRequest(root+"/pulls?state=all&sort=updated&direction=desc&per_page=30",token)};
  }
  if(type==="issues"){
   const rows=await githubRequest<Array<{pull_request?:unknown}>>(root+"/issues?state=all&sort=updated&direction=desc&per_page=30",token);
   return {...base,available:true,reason:null,items:rows.filter(row=>!row.pull_request)};
  }
  const runs=await githubRequest<{workflow_runs:unknown[]}>(root+"/actions/runs?per_page=30",token);
  return {...base,available:true,reason:null,items:runs.workflow_runs??[]};
 }catch(error){
  return {...base,items:[],available:false,reason:reasonOf(error)};
 }
}

export async function getMonitoring(userId:string,requested:string|null){
 const type:MonitoringType=(["pulls","issues","workflows","security","checks","rules"] as const).includes(requested as MonitoringType)
  ? requested as MonitoringType
  : "pulls";
 const tracked=await listTrackedRepositories(userId);
 const active=tracked.filter(repo=>repo.tracking&&!repo.disabled);
 const all=active.slice(0,10);
 // Se consultan los repositorios en paralelo con un máximo de 10 para acotar la latencia.
 const results=await Promise.all(all.map(repo=>inspectRepository(repo,type)));
 return {
  module:type,
  capturedAt:new Date().toISOString(),
  repositories:results,
  coverage:{requested:all.length,returned:results.length,truncated:active.length>10,totalTracked:active.length},
 };
}
