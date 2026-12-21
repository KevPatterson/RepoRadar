import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
import {env} from "@/lib/env";
import {webhookDeliveryPath} from "@/server/data/paths";
import {createPrivateJson,inspectPrivateObject,readPrivateJson,updatePrivateJson} from "@/server/storage/blob";
import {listUsersForInstallation,unlinkInstallationFromUser} from "@/server/github/install-index";
import {getTrackedRepository} from "@/server/repositories/store";
import {appendActivityEvent} from "@/server/events/store";
type Delivery={deliveryId:string;status:"processing"|"processed"|"failed";leaseUntil:string;updatedAt:string};
type Payload={action?:string;installation?:{id:number};repository?:{id:number;full_name:string;html_url:string};commits?:Array<{id:string;message:string;timestamp?:string;url?:string}>;head_commit?:{id:string;message:string;timestamp?:string;url?:string}|null;release?:{id:number;tag_name:string;name:string|null;html_url:string;published_at:string|null};pull_request?:{id:number;number:number;title:string;state:string;merged:boolean;html_url:string;updated_at:string};issue?:{id:number;number:number;title:string;state:string;html_url:string;updated_at:string};workflow_run?:{id:number;name:string;status:string;conclusion:string|null;html_url:string;head_branch:string;updated_at:string}};
function validSignature(body:Uint8Array,signature:string|null,secret:string){if(!signature||!/^sha256=[a-f0-9]{64}$/i.test(signature))return false;const actual=Buffer.from(signature.slice(7),"hex"),expected=createHmac("sha256",secret).update(body).digest();return actual.length===expected.length&&timingSafeEqual(actual,expected);}
async function claim(id:string){const path=webhookDeliveryPath(id),old=await readPrivateJson<Delivery>(path),next:Delivery={deliveryId:id,status:"processing",leaseUntil:new Date(Date.now()+300000).toISOString(),updatedAt:new Date().toISOString()};if(!old){try{await createPrivateJson(path,next);return "claimed";}catch{return "busy";}}if(old.status==="processed")return "duplicate";if(old.status==="processing"&&Date.parse(old.leaseUntil)>Date.now())return "busy";const meta=await inspectPrivateObject(path);try{await updatePrivateJson(path,next,meta.etag);return "claimed";}catch{return "busy";}}
async function finish(id:string,status:Delivery["status"]){const path=webhookDeliveryPath(id),old=await readPrivateJson<Delivery>(path);if(!old)return;const meta=await inspectPrivateObject(path);await updatePrivateJson(path,{...old,status,leaseUntil:new Date(0).toISOString(),updatedAt:new Date().toISOString()},meta.etag);}
export async function processGitHubWebhook(body:Uint8Array,signature:string|null,name:string|null,id:string|null){
 if(!env.GITHUB_WEBHOOK_SECRET||!validSignature(body,signature,env.GITHUB_WEBHOOK_SECRET))return {status:401,body:{error:"invalid_signature"}};
 if(!id||!/^[A-Za-z0-9._-]{1,160}$/.test(id)||!name)return {status:400,body:{error:"invalid_headers"}};
 let payload:Payload;try{payload=JSON.parse(new TextDecoder().decode(body)) as Payload;}catch{return {status:400,body:{error:"invalid_json"}};}
 const claimed=await claim(id);if(claimed==="duplicate")return {status:200,body:{ok:true,duplicate:true}};if(claimed==="busy")return {status:202,body:{ok:true,processing:true}};
 try{
  const installationId=payload.installation?.id;
  if(name==="installation"&&installationId&&payload.action==="deleted"){const users=await listUsersForInstallation(installationId);for(const user of users)await unlinkInstallationFromUser(installationId,user);await finish(id,"processed");return {status:200,body:{ok:true,installationRemoved:true}};}
  const repoId=payload.repository?.id;if(!installationId||!repoId){await finish(id,"processed");return {status:200,body:{ok:true,ignored:true}};}
  const users=await listUsersForInstallation(installationId);let count=0;const observedAt=new Date().toISOString();
  for(const userId of users){const repo=await getTrackedRepository(userId,repoId);if(!repo||repo.installationId!==installationId||!repo.tracking)continue;const common={userId,repositoryId:repoId,repositoryFullName:repo.fullName,observedAt,source:"webhook" as const};let events:Array<{type:"commit"|"release"|"pull_request"|"issue"|"workflow_run";title:string;summary:string;url:string;occurredAt:string;sourceId:string}>=[];
   if(name==="push")events=(payload.commits??(payload.head_commit?[payload.head_commit]:[])).slice(-20).map(x=>({...common,type:"commit",title:x.message.split("\n")[0].slice(0,160),summary:"Commit recibido · "+x.id.slice(0,7),url:x.url??payload.repository?.html_url??"https://github.com/"+repo.fullName,occurredAt:x.timestamp??observedAt,sourceId:x.id}));
   else if(name==="release"&&payload.action==="published"&&payload.release){const x=payload.release;events=[{...common,type:"release",title:x.name||x.tag_name,summary:"Release publicada: "+x.tag_name,url:x.html_url,occurredAt:x.published_at??observedAt,sourceId:String(x.id)}];}
   else if(name==="pull_request"&&payload.pull_request){const x=payload.pull_request;events=[{...common,type:"pull_request",title:"#"+x.number+" · "+x.title,summary:"Pull request "+payload.action+" · "+x.state+(x.merged?" · merged":""),url:x.html_url,occurredAt:x.updated_at,sourceId:"pr:"+x.id+":"+payload.action+":"+x.updated_at}];}
   else if(name==="issues"&&payload.issue){const x=payload.issue;events=[{...common,type:"issue",title:"#"+x.number+" · "+x.title,summary:"Issue "+payload.action+" · "+x.state,url:x.html_url,occurredAt:x.updated_at,sourceId:"issue:"+x.id+":"+payload.action+":"+x.updated_at}];}
   else if(name==="workflow_run"&&payload.workflow_run){const x=payload.workflow_run;events=[{...common,type:"workflow_run",title:x.name,summary:"Workflow "+x.status+(x.conclusion?" · "+x.conclusion:"")+" · "+x.head_branch,url:x.html_url,occurredAt:x.updated_at,sourceId:"run:"+x.id+":"+x.status+":"+x.conclusion}];}
   for(const event of events){if(repo.mutedEventTypes?.includes(event.type))continue;if(await appendActivityEvent(event))count++;}
  }
  await finish(id,"processed");return {status:200,body:{ok:true,persisted:count}};
 }catch{await finish(id,"failed").catch(()=>undefined);return {status:500,body:{error:"processing_failed"}};}
}
