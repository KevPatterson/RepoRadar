import "server-only";
import {env} from "@/lib/env";
import {verifyGitHubWebhookSignature} from "@/lib/security/webhook-signature";
import {webhookDeliveryPath} from "@/server/data/paths";
import {createPrivateJson,mutatePrivateJson,readPrivateJson} from "@/server/storage/blob";
import {listUsersForInstallation,unlinkInstallationFromUser} from "@/server/github/install-index";
import {getTrackedRepository,stopTrackingForInstallation,stopTrackingForRepositories,updateTrackedRepository,type GitHubRepositorySnapshot} from "@/server/repositories/store";
import {appendActivityEvent,type NewActivityEvent} from "@/server/events/store";

type Delivery={deliveryId:string;status:"processing"|"processed"|"failed";leaseUntil:string;updatedAt:string};

type WebhookRepository=Partial<GitHubRepositorySnapshot>&{id:number;full_name:string;html_url:string};

type Payload={
 action?:string;
 installation?:{id:number};
 repository?:WebhookRepository;
 repositories?:Array<{id:number}>;
 repositories_removed?:Array<{id:number}>;
 commits?:Array<{id:string;message:string;timestamp?:string;url?:string}>;
 head_commit?:{id:string;message:string;timestamp?:string;url?:string}|null;
 release?:{id:number;tag_name:string;name:string|null;html_url:string;published_at:string|null};
 pull_request?:{id:number;number:number;title:string;state:string;merged:boolean;html_url:string;updated_at:string};
 issue?:{id:number;number:number;title:string;state:string;html_url:string;updated_at:string};
 workflow_run?:{id:number;name:string;status:string;conclusion:string|null;html_url:string;head_branch:string;updated_at:string};
 alert?:{number?:number;state?:string;html_url?:string;created_at?:string;updated_at?:string;rule?:{description?:string;severity?:string};security_advisory?:{summary?:string;severity?:string};secret_type_display_name?:string;dependency?:{package?:{name?:string}}};
};

const MAX_BODY_BYTES=5*1024*1024;
const LEASE_MS=5*60*1000;

async function claim(id:string):Promise<"claimed"|"duplicate"|"busy">{
 const path=webhookDeliveryPath(id);
 const old=await readPrivateJson<Delivery>(path);
 if(old?.status==="processed")return "duplicate";
 const now=Date.now();
 if(old?.status==="processing"&&Date.parse(old.leaseUntil)>now)return "busy";
 const next:Delivery={deliveryId:id,status:"processing",leaseUntil:new Date(now+LEASE_MS).toISOString(),updatedAt:new Date(now).toISOString()};
 if(!old){
  try{
   await createPrivateJson(path,next);
   return "claimed";
  }catch{
   // Otra instancia ha creado el registro a la vez.
   return "busy";
  }
 }
 try{
  await mutatePrivateJson<Delivery>(path,current=>{
   if(current.status==="processed")throw new Error("DELIVERY_ALREADY_PROCESSED");
   if(current.status==="processing"&&Date.parse(current.leaseUntil)>Date.now())throw new Error("DELIVERY_BUSY");
   return next;
  });
  return "claimed";
 }catch(error){
  if(error instanceof Error&&error.message==="DELIVERY_ALREADY_PROCESSED")return "duplicate";
  return "busy";
 }
}

async function finish(id:string,status:Delivery["status"]){
 const path=webhookDeliveryPath(id);
 await mutatePrivateJson<Delivery>(path,current=>({
  ...current,
  status,
  leaseUntil:new Date(0).toISOString(),
  updatedAt:new Date().toISOString(),
 }));
}

/**
 * Actualiza los metadatos del repositorio cuando el payload del webhook los incluye.
 * No modifica los campos de seguimiento ni el historial de eventos.
 */
async function syncRepositoryMetadata(userId:string,repositoryId:number,payload:Payload){
 const raw=payload.repository;
 if(!raw)return;
 await updateTrackedRepository(userId,repositoryId,current=>{
  const next={...current,updatedAt:new Date().toISOString()};
  if(typeof raw.full_name==="string"&&raw.full_name.includes("/")){
   next.fullName=raw.full_name;
   next.ownerLogin=raw.owner?.login??raw.full_name.split("/")[0]??current.ownerLogin;
  }
  if(typeof raw.html_url==="string")next.htmlUrl=raw.html_url;
  if(raw.description!==undefined)next.description=raw.description??null;
  if(typeof raw.private==="boolean")next.isPrivate=raw.private;
  if(raw.language!==undefined)next.language=raw.language??null;
  if(typeof raw.stargazers_count==="number")next.stars=raw.stargazers_count;
  if(typeof raw.forks_count==="number")next.forks=raw.forks_count;
  if(typeof raw.open_issues_count==="number")next.openIssues=raw.open_issues_count;
  if(typeof raw.default_branch==="string"&&raw.default_branch)next.defaultBranch=raw.default_branch;
  if(typeof raw.archived==="boolean")next.archived=raw.archived;
  if(typeof raw.disabled==="boolean")next.disabled=raw.disabled;
  if(raw.pushed_at!==undefined)next.githubPushedAt=raw.pushed_at??null;
  return next;
 });
}

export async function processGitHubWebhook(body:Uint8Array,signature:string|null,name:string|null,id:string|null){
 if(body.byteLength>MAX_BODY_BYTES)return {status:413,body:{error:"payload_too_large"}};
 if(!env.GITHUB_WEBHOOK_SECRET||!verifyGitHubWebhookSignature(body,signature,env.GITHUB_WEBHOOK_SECRET))return {status:401,body:{error:"invalid_signature"}};
 if(!id||!/^[A-Za-z0-9._-]{1,160}$/.test(id)||!name||!/^[a-z_]{1,64}$/.test(name))return {status:400,body:{error:"invalid_headers"}};
 let payload:Payload;
 try{
  payload=JSON.parse(new TextDecoder().decode(body)) as Payload;
 }catch{
  return {status:400,body:{error:"invalid_json"}};
 }
 if(name==="ping")return {status:200,body:{ok:true,pong:true}};
 const claimed=await claim(id);
 if(claimed==="duplicate")return {status:200,body:{ok:true,duplicate:true}};
 if(claimed==="busy")return {status:202,body:{ok:true,processing:true}};
 try{
  const installationId=payload.installation?.id;
  if(name==="installation"&&installationId){
   if(payload.action==="deleted"){
    const users=await listUsersForInstallation(installationId);
    for(const user of users){
     await stopTrackingForInstallation(user,installationId,"installation_removed");
     await unlinkInstallationFromUser(installationId,user);
    }
    await finish(id,"processed");
    return {status:200,body:{ok:true,installationRemoved:true}};
   }
   await finish(id,"processed");
   return {status:200,body:{ok:true,ignored:true}};
  }
  if(name==="installation_repositories"&&installationId){
   const removed=(payload.repositories_removed??payload.repositories??[]).map(item=>item.id).filter(value=>Number.isSafeInteger(value)&&value>0);
   if(payload.action==="removed"&&removed.length){
    const users=await listUsersForInstallation(installationId);
    for(const user of users)await stopTrackingForRepositories(user,removed,"installation_repository_removed");
   }
   await finish(id,"processed");
   return {status:200,body:{ok:true,repositoriesUpdated:removed.length}};
  }
  const repoId=payload.repository?.id;
  if(!installationId||!repoId){
   await finish(id,"processed");
   return {status:200,body:{ok:true,ignored:true}};
  }
  const users=await listUsersForInstallation(installationId);
  let count=0;
  const observedAt=new Date().toISOString();
  for(const userId of users){
   const repo=await getTrackedRepository(userId,repoId);
   if(!repo||repo.installationId!==installationId||!repo.tracking)continue;
   await syncRepositoryMetadata(userId,repoId,payload);
   const common={userId,repositoryId:repoId,repositoryFullName:repo.fullName,observedAt,source:"webhook" as const};
   let events:NewActivityEvent[]=[];
   if(name==="push"){
    events=(payload.commits??(payload.head_commit?[payload.head_commit]:[])).slice(-20).map(x=>({
     ...common,
     type:"commit",
     title:x.message.split("\n")[0].slice(0,160),
     summary:"Commit recibido · "+x.id.slice(0,7),
     url:x.url??payload.repository?.html_url??"https://github.com/"+repo.fullName,
     occurredAt:x.timestamp??observedAt,
     sourceId:x.id,
    }));
   }else if(name==="release"&&payload.action==="published"&&payload.release){
    const x=payload.release;
    events=[{...common,type:"release",title:x.name||x.tag_name,summary:"Release publicada: "+x.tag_name,url:x.html_url,occurredAt:x.published_at??observedAt,sourceId:String(x.id)}];
   }else if(name==="pull_request"&&payload.pull_request){
    const x=payload.pull_request;
    events=[{...common,type:"pull_request",title:"#"+x.number+" · "+x.title,summary:"Pull request "+payload.action+" · "+x.state+(x.merged?" · merged":""),url:x.html_url,occurredAt:x.updated_at,sourceId:"pr:"+x.id+":"+payload.action+":"+x.updated_at}];
   }else if(name==="issues"&&payload.issue){
    const x=payload.issue;
    events=[{...common,type:"issue",title:"#"+x.number+" · "+x.title,summary:"Issue "+payload.action+" · "+x.state,url:x.html_url,occurredAt:x.updated_at,sourceId:"issue:"+x.id+":"+payload.action+":"+x.updated_at}];
   }else if(name==="workflow_run"&&payload.workflow_run){
    const x=payload.workflow_run;
    events=[{...common,type:"workflow_run",title:x.name,summary:"Workflow "+x.status+(x.conclusion?" · "+x.conclusion:"")+" · "+x.head_branch,url:x.html_url,occurredAt:x.updated_at,sourceId:"run:"+x.id+":"+x.status+":"+x.conclusion}];
   }else if(name==="code_scanning_alert"||name==="dependabot_alert"||name==="secret_scanning_alert"){
    const x=payload.alert;
    if(x&&payload.action==="created"){
     const title=name==="secret_scanning_alert"
      ?("Alerta de secreto"+(x.secret_type_display_name?" · "+x.secret_type_display_name:""))
      :name==="dependabot_alert"
       ?("Alerta de dependencia"+(x.dependency?.package?.name?" · "+x.dependency.package.name:""))
       :("Alerta de análisis de código"+(x.rule?.description?" · "+x.rule.description:""));
     const summary=name==="secret_scanning_alert"
      ?"Secreto detectado por GitHub · "+String(x.state??"open")
      :(x.security_advisory?.summary??"Alerta de seguridad detectada por GitHub · "+String(x.state??"open"));
     events=[{...common,type:"security_alert",title,summary,url:x.html_url??("https://github.com/"+repo.fullName+"/security"),occurredAt:x.created_at??x.updated_at??observedAt,sourceId:name+":"+String(x.number??x.updated_at??observedAt)}];
    }
   }
   for(const event of events){
    if(repo.mutedEventTypes?.includes(event.type))continue;
    if(await appendActivityEvent(event))count++;
   }
  }
  await finish(id,"processed");
  return {status:200,body:{ok:true,persisted:count}};
 }catch{
  await finish(id,"failed").catch(()=>undefined);
  return {status:500,body:{error:"processing_failed"}};
 }
}
