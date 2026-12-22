import "server-only";
import {DATA_SCHEMA_VERSION} from "@/lib/constants";
import {eventPath,eventPrefix} from "@/server/data/paths";
import {assertPrivateBlobPath} from "@/server/storage/blob-path";
import {createPrivateJson,listPrivateObjects,mutatePrivateJson,readPrivateJson} from "@/server/storage/blob";
import {deliverExternalNotification} from "@/server/notifications/integrations";
import {ACTIVITY_EVENT_TYPES,activityEventId,type ActivityEventType} from "./types";

export type ActivityEvent={
 schemaVersion:number;
 eventId:string;
 userId:string;
 repositoryId:number;
 repositoryFullName:string;
 type:ActivityEventType;
 title:string;
 summary:string;
 url:string;
 occurredAt:string;
 observedAt:string;
 source:"polling"|"webhook";
 sourceId:string;
 readAt:string|null;
 saved:boolean;
};

export type NewActivityEvent={
 userId:string;
 repositoryId:number;
 repositoryFullName:string;
 type:ActivityEventType;
 title:string;
 summary:string;
 url:string;
 occurredAt:string;
 observedAt:string;
 source:"polling"|"webhook";
 sourceId:string;
};

function isoOr(value:string,fallback:string){
 const time=Date.parse(value);
 return Number.isFinite(time)?new Date(time).toISOString():fallback;
}

function safeGitHubUrl(value:string,repositoryFullName:string){
 try{
  const url=new URL(value);
  if(url.protocol==="https:"&&url.hostname==="github.com")return url.toString();
 }catch{
  // Se usa el fallback del repositorio.
 }
 const [owner,repo]=repositoryFullName.split("/");
 return "https://github.com/"+(owner?encodeURIComponent(owner):"")+"/"+(repo?encodeURIComponent(repo):"");
}

/**
 * Persiste un evento inmutable y deduplicado.
 * Devuelve true solo si el evento se ha creado en esta llamada.
 */
export async function appendActivityEvent(input:NewActivityEvent):Promise<boolean>{
 if(!Number.isSafeInteger(input.repositoryId)||input.repositoryId<=0)throw new Error("INVALID_REPOSITORY_ID");
 if(!ACTIVITY_EVENT_TYPES.includes(input.type))throw new Error("INVALID_EVENT_TYPE");
 const now=new Date().toISOString();
 const occurredAt=isoOr(input.occurredAt,now);
 const observedAt=isoOr(input.observedAt,now);
 const sourceId=input.sourceId.trim();
 if(!sourceId)throw new Error("INVALID_EVENT_SOURCE");
 const eventId=activityEventId(input.repositoryId,input.type,sourceId);
 const path=eventPath(input.userId,eventId,occurredAt);
 const value:ActivityEvent={
  schemaVersion:DATA_SCHEMA_VERSION,
  eventId,
  userId:input.userId,
  repositoryId:input.repositoryId,
  repositoryFullName:input.repositoryFullName.slice(0,200),
  type:input.type,
  title:input.title.trim().slice(0,200)||"Sin título",
  summary:input.summary.trim().slice(0,500),
  url:safeGitHubUrl(input.url,input.repositoryFullName),
  occurredAt,
  observedAt,
  source:input.source,
  sourceId:sourceId.slice(0,200),
  readAt:null,
  saved:false,
 };
 try{
  await createPrivateJson(path,value);
 }catch(error){
  const existing=await readPrivateJson<ActivityEvent>(path);
  if(existing&&existing.eventId===eventId&&existing.userId===input.userId)return false;
  throw error;
 }
 // La entrega externa es best-effort y registra su propio estado; nunca revierte el evento.
 await deliverExternalNotification(input.userId,{
  repositoryFullName:value.repositoryFullName,
  type:value.type,
  title:value.title,
  summary:value.summary,
  url:value.url,
 }).catch(()=>undefined);
 return true;
}

export async function listActivityEvents(userId:string,limit=300):Promise<ActivityEvent[]>{
 const page=await listPrivateObjects(eventPrefix(userId),50000);
 const settled=await Promise.allSettled(page.blobs.map(item=>readPrivateJson<ActivityEvent>(item.pathname)));
 const rows:ActivityEvent[]=[];
 for(const item of settled)if(item.status==="fulfilled"&&item.value&&item.value.userId===userId&&item.value.eventId)rows.push(item.value);
 const max=Math.min(Math.max(1,limit),50000);
 return rows
  .sort((a,b)=>{
   const diff=Date.parse(b.occurredAt)-Date.parse(a.occurredAt);
   return Number.isFinite(diff)&&diff!==0?diff:b.observedAt.localeCompare(a.observedAt);
  })
  .slice(0,max);
}

export async function updateActivityEvent(
 userId:string,
 eventId:string,
 patch:Partial<Pick<ActivityEvent,"readAt"|"saved">>,
):Promise<boolean>{
 if(!/^[a-f0-9]{40}$/.test(eventId))return false;
 const page=await listPrivateObjects(eventPrefix(userId),50000);
 const match=page.blobs.find(item=>item.pathname.endsWith("/"+eventId+".json"));
 if(!match)return false;
 const path=assertPrivateBlobPath(match.pathname);
 const current=await readPrivateJson<ActivityEvent>(path);
 if(!current||current.userId!==userId||current.eventId!==eventId)return false;
 await mutatePrivateJson<ActivityEvent>(path,event=>{
  if(event.userId!==userId||event.eventId!==eventId)throw new Error("EVENT_NOT_FOUND");
  return {...event,...patch};
 });
 return true;
}
