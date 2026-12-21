import "server-only";
import {z} from "zod";
import {integrationsPath} from "@/server/data/paths";
import {createPrivateJson,inspectPrivateObject,readPrivateJson,updatePrivateJson} from "@/server/storage/blob";
import {decryptSecret,encryptSecret,type EncryptedSecret} from "@/server/security/crypto";
type Document={schemaVersion:1;discord:{webhook:EncryptedSecret}|null;telegram:{token:EncryptedSecret;chatId:string}|null;updatedAt:string};
const discordSchema=z.string().url().max(400).refine(v=>{try{const u=new URL(v);return u.protocol==="https:"&&(u.hostname==="discord.com"||u.hostname==="discordapp.com")&&/^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+\/?$/.test(u.pathname);}catch{return false;}});
const telegramSchema=z.string().regex(/^\d{5,}:[A-Za-z0-9_-]{20,}$/);
const chatSchema=z.string().trim().min(1).max(64).regex(/^-?\d{1,30}$/);
async function doc(userId:string){return await readPrivateJson<Document>(integrationsPath(userId))??{schemaVersion:1,discord:null,telegram:null,updatedAt:new Date(0).toISOString()};}
async function save(userId:string,value:Document){const path=integrationsPath(userId),old=await readPrivateJson<Document>(path);if(old){const meta=await inspectPrivateObject(path);await updatePrivateJson(path,value,meta.etag);}else await createPrivateJson(path,value);}
export async function integrationStatus(userId:string){const d=await doc(userId);return {discord:Boolean(d.discord),telegram:Boolean(d.telegram)};}
export async function setDiscord(userId:string,value:string){const d=await doc(userId);await save(userId,{...d,discord:{webhook:encryptSecret(discordSchema.parse(value))},updatedAt:new Date().toISOString()});}
export async function setTelegram(userId:string,token:string,chatId:string){const d=await doc(userId);await save(userId,{...d,telegram:{token:encryptSecret(telegramSchema.parse(token)),chatId:chatSchema.parse(chatId)},updatedAt:new Date().toISOString()});}
export async function deleteIntegration(userId:string,channel:"discord"|"telegram"){const d=await doc(userId);await save(userId,{...d,[channel]:null,updatedAt:new Date().toISOString()});}
function allowedGitHubURL(value:string){try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="github.com"?u.toString():null;}catch{return null;}}
export async function deliverExternalNotification(userId:string,event:{repositoryFullName:string;type:string;title:string;summary:string;url:string}){
 const {getUserPreferences}=await import("@/server/users/preferences");const p=await getUserPreferences(userId);if(!p.notifications.discord&&!p.notifications.telegram)return;
 const d=await doc(userId);const link=allowedGitHubURL(event.url);const message=("RepoRadar · "+event.repositoryFullName+"\n"+event.type+" — "+event.title+"\n"+event.summary+(link?"\n"+link:"")).slice(0,1800);
 const tasks:Promise<unknown>[]=[];
 if(p.notifications.discord&&d.discord){const url=decryptSecret(d.discord.webhook);tasks.push(fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({content:message,allowed_mentions:{parse:[]}}),cache:"no-store",signal:AbortSignal.timeout(5000)}).then(r=>{if(!r.ok)throw new Error("DISCORD_DELIVERY_FAILED");}));}
 if(p.notifications.telegram&&d.telegram){const token=decryptSecret(d.telegram.token);tasks.push(fetch("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:d.telegram.chatId,text:message,disable_web_page_preview:true}),cache:"no-store",signal:AbortSignal.timeout(5000)}).then(r=>{if(!r.ok)throw new Error("TELEGRAM_DELIVERY_FAILED");}));}
 await Promise.allSettled(tasks);
}
