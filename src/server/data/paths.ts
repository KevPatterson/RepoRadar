import "server-only";
import {createHash} from "node:crypto";
import {STORAGE_PREFIX} from "@/lib/constants";
const root=STORAGE_PREFIX;
function segment(value:string,label:string){if(!/^[A-Za-z0-9._-]{1,160}$/.test(value)||value==="."||value==="..")throw new Error("Invalid "+label);return value;}
export const userRoot=(id:string)=>root+"/users/"+segment(id,"user ID");
export const userPrefix=(id:string)=>userRoot(id)+"/";
export const profilePath=(id:string)=>userRoot(id)+"/profile.json";
export const preferencesPath=(id:string)=>userRoot(id)+"/preferences.json";
export const publicProfilePointerPath=(id:string)=>userRoot(id)+"/public-profile.json";
export const aiSummaryPrefix=(id:string)=>userRoot(id)+"/ai-summaries/";
export const userIndexPath=(id:string)=>root+"/system/user-index/"+segment(id,"user ID")+".json";
export const userIndexPrefix=()=>root+"/system/user-index/";
export const integrationsPath=(id:string)=>userRoot(id)+"/notifications/integrations.json";
export const aiSummaryPath=(id:string,repoId:number)=>userRoot(id)+"/ai-summaries/"+segment(String(repoId),"repository ID")+".json";
export const connectionPath=(id:string,c:string)=>userRoot(id)+"/github-connections/"+segment(c,"connection ID")+".json";
export const repositoryPath=(id:string,r:number|string)=>userRoot(id)+"/repositories/"+segment(String(r),"repository ID")+".json";
export const repositoryPrefix=(id:string)=>userRoot(id)+"/repositories/";
export const eventPrefix=(id:string)=>userRoot(id)+"/events/";
export const collectionPrefix=(id:string)=>userRoot(id)+"/collections/";
export const collectionPath=(id:string,c:string)=>collectionPrefix(id)+segment(c,"collection ID")+".json";
export const identityIndexPath=(id:number)=>root+"/identity-index/"+createHash("sha256").update(String(id)).digest("hex")+".json";
export const installationUsersPath=(id:number)=>root+"/installation-index/"+segment(String(id),"installation ID")+".json";
export const webhookDeliveryPath=(id:string)=>root+"/webhook-deliveries/"+segment(id,"delivery ID")+".json";
export function eventPath(userId:string,eventId:string,dateValue:string){const date=new Date(dateValue);if(!Number.isFinite(date.getTime()))throw new Error("Invalid event date");return eventPrefix(userId)+date.getUTCFullYear()+"/"+String(date.getUTCMonth()+1).padStart(2,"0")+"/"+segment(eventId,"event ID")+".json";}
export const publicProjectionPath=(kind:"profiles"|"collections"|"projects",id:string)=>root+"/public-projections/"+kind+"/"+segment(id,"public ID")+".json";
export const publicProjectionPrefix=(kind:"profiles"|"collections"|"projects")=>root+"/public-projections/"+kind+"/";
export const moderationReportPrefix=()=>root+"/moderation/reports/";
export const moderationReportPath=(id:string)=>moderationReportPrefix()+segment(id,"report ID")+".json";
