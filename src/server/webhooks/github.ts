import "server-only";
import {env} from "@/lib/env";
import {verifyGitHubWebhookSignature} from "@/lib/security/webhook-signature";
import {webhookDeliveryPath} from "@/server/data/paths";
import {createPrivateJson,inspectPrivateObject,readPrivateJson,updatePrivateJson} from "@/server/storage/blob";
import {listUsersForInstallation,unlinkInstallationFromUser} from "@/server/github/install-index";
import {getTrackedRepository} from "@/server/repositories/store";
import {appendActivityEvent} from "@/server/events/store";
type Delivery={deliveryId:string;status:"processing"|"processed"|"failed";leaseUntil:string;updatedAt:string};
type Payload={action?:string;installation?:{id:number};repository?:{id:number;full_name:string;html_url:string};commits?:Array<{id:string;message:string;timestamp?:string;url?:string}>;head_commit?:{id:string;message:string;timestamp?:string;url?:string}|null;release?:{id:number;tag_name:string;name:string|null;html_url:string;published_at:string|null};pull_request?:{id:number;number:number;title:string;state:string;merged:boolean;html_url:string;updated_at:string};issue?:{id:number;number:number;title:string;state:string;html_url:string;updated_at:string};workflow_run?:{id:number;name:string;status:string;conclusion:string|null;html_url:string;head_branch:string;updated_at:string}};
async function claim(id:string){
 const path=webhookDeliveryPath(id);const current=await readPrivateJson<Delivery>(path);const now=new Date().toISOString();const next:Delivery={deliveryId:id,status:"processing",leaseUntil:new Date(Date.now()+300000).toISOString(),updatedAt:now};
 if(!current){try{await createPrivateJson(path,next);return "claimed";}catch{const raced=await readPrivateJson<Delivery>(path);if(raced?.status==="processed")return "duplicate";if(raced?.status==="processing"&&Date.parse(raced.leaseUntil)>Date.now())return "busy";return "busy";}}
 if(current.status==="processed")return "duplicate";if(current.status==="processing"&&Date.parse(current.leaseUntil)>Date.now())return "busy";const meta=await inspectPrivateObject(path);try{await updatePrivateJson(path,next,meta.etag);return "claimed";}catch{return "busy";}
}
async function finish(id:string,status:Delivery["status"]){const path=webhookDeliveryPath(id);const current=await readPrivateJson<Delivery>(path);if(!current)return;const meta=await inspectPrivateObject(path);await updatePrivateJson(path,{...current,status,leaseUntil:new Date(0).toISOString(),updatedAt:new Date().toISOString()},meta.etag);}
export async function processGitHubWebhook(body:Uint8Array,signature:string|null,name:string|null,id:string|null){
 if(!env.GITHUB_WEBHOOK_SECRET||!verifyGitHubWebhookSignature(body,signature,env.GITHUB_WEBHOOK_SECRET))return {status:401,body:{error:"invalid_signature"}};
 if(!id||!/^[A-Za-z0-9._-]{1,160}$/.test(id)||!name)return {status:400,body:{error:"invalid_headers"}};
 let payload:Payload;try{payload=JSON.parse(new TextDecoder().decode(body)) as Payload;}catch{return {status:400,body:{error:"invalid_json"}};}
 const state=await claim(id);if(state==="duplicate")return {status:200,body:{ok:true,duplicate:true}};if(state==="busy")return {status:202,body:{ok:true,processing:true}};
 try{
  const installationId=payload.installation?.id;
  if(name==="installation"&&installationId&&payload.action==="deleted"){const users=await listUsersForInstallation(installationId);for(const user of users)await unlinkInstallationFromUser(installationId,user);await finish(id,"processed");return {status:200,body:{ok:true,installationRemoved:true}};}
  const repositoryId=payload.repository?.id;
  if(!installationId||!repositoryId){await finish(id,"processed");return {status:200,body:{ok:true,ignored:true}};}
  const users=await listUsersForInstallation(installationId);let persisted=0;const observedAt=new Date().toISOString();
  for(const userId of users){
   const repo=await getTrackedRepository(userId,repositoryId);if(!repo||repo.installationId!==installationId||!repo.tracking)continue;
   const common={userId,repositoryId,repositoryFullName:repo.fullName,observedAt,source:"webhook" as const};
   let events:Array<{type:"commit"|"release"|"pull_request"|"issue"|"workflow_run";title:string;summary:string;url:string;occurredAt:string;sourceId:string}>=[];
   if(name==="push"){events=(payload.commits??(payload.head_commit?[payload.head_commit]:[])).slice(-20).map(commit=>({...common,type:"commit" as const,title:commit.message.split("\n")[0].slice(0,160),summary:"Commit recibido · "+commit.id.slice(0,7),url:commit.url??payload.repository?.html_url??"https://github.com/"+repo.fullName,occurredAt:commit.timestamp??observedAt,sourceId:commit.id}));}
   else if(name==="release"&&payload.action==="published"&&payload.release){const x=payload.release;events=[{...common,type:"release",title:x.name||x.tag_name,summary:"Release publicada: "+x.tag_name,url:x.html_url,occurredAt:x.published_at??observedAt,sourceId:String(x.id)}];}
   else if(name==="pull_request"&&payload.pull_request){const x=payload.pull_request;events=[{...common,type:"pull_request",title:"#"+x.number+" · "+x.title,summary:"Pull request "+(payload.action??"updated")+" · "+x.state+(x.merged?" · merged":""),url:x.html_url,occurredAt:x.updated_at,sourceId:"pr:"+x.id+":"+payload.action+":"+x.updated_at}];}
   else if(name==="issues"&&payload.issue){const x=payload.issue;events=[{...common,type:"issue",title:"#"+x.number+" · "+x.title,summary:"Issue "+(payload.action??"updated")+" · "+x.state,url:x.html_url,occurredAt:x.updated_at,sourceId:"issue:"+x.id+":"+payload.action+":"+x.updated_at}];}
   else if(name==="workflow_run"&&payload.workflow_run){const x=payload.workflow_run;events=[{...common,type:"workflow_run",title:x.name,summary:"Workflow "+x.status+(x.conclusion?" · "+x.conclusion:"")+" · "+x.head_branch,url:x.html_url,occurredAt:x.updated_at,sourceId:"run:"+x.id+":"+x.status+":"+x.conclusion}];}
   for(const event of events){if(repo.mutedEventTypes?.includes(event.type))continue;if(await appendActivityEvent(event))persisted++;}
  }
  await finish(id,"processed");return {status:200,body:{ok:true,persisted}};
 }catch{await finish(id,"failed").catch(()=>undefined);return {status:500,body:{error:"processing_failed"}};}
}
