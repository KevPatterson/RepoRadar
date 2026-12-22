import "server-only";
import {z} from "zod";
import {integrationsPath} from "@/server/data/paths";
import {readPrivateJson,upsertPrivateJson} from "@/server/storage/blob";
import {decryptSecret,encryptSecret,type EncryptedSecret} from "@/server/security/crypto";

export type DeliveryState={at:string;ok:boolean;error?:string};
type Document={
 schemaVersion:1;
 discord:{webhook:EncryptedSecret}|null;
 telegram:{token:EncryptedSecret;chatId:string}|null;
 lastDelivery?:{discord?:DeliveryState;telegram?:DeliveryState};
 updatedAt:string;
};
type Channel="discord"|"telegram";

const discordSchema=z.string().url().max(400).refine(value=>{
 try{
  const url=new URL(value);
  return url.protocol==="https:"&&(url.hostname==="discord.com"||url.hostname==="discordapp.com")&&/^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+\/?$/.test(url.pathname);
 }catch{
  return false;
 }
});
const telegramSchema=z.string().regex(/^\d{5,}:[A-Za-z0-9_-]{20,}$/);
const chatSchema=z.string().trim().min(1).max(64).regex(/^-?\d{1,30}$/);

function emptyDoc():Document{
 return {schemaVersion:1,discord:null,telegram:null,lastDelivery:{},updatedAt:new Date(0).toISOString()};
}

async function doc(userId:string):Promise<Document>{
 const stored=await readPrivateJson<Document>(integrationsPath(userId));
 return stored?{...emptyDoc(),...stored,lastDelivery:stored.lastDelivery??{}}:emptyDoc();
}

async function updateDoc(userId:string,mutate:(current:Document)=>Document){
 const now=new Date().toISOString();
 return upsertPrivateJson<Document>(
  integrationsPath(userId),
  ()=>mutate({...emptyDoc(),updatedAt:now}),
  current=>mutate({...emptyDoc(),...current,lastDelivery:current.lastDelivery??{},updatedAt:now}),
 );
}

export async function integrationStatus(userId:string){
 const d=await doc(userId);
 return {
  discord:Boolean(d.discord),
  telegram:Boolean(d.telegram),
  lastDelivery:{
   discord:d.lastDelivery?.discord??null,
   telegram:d.lastDelivery?.telegram??null,
  },
 };
}

export async function setDiscord(userId:string,value:string){
 const webhook=encryptSecret(discordSchema.parse(value));
 await updateDoc(userId,current=>({...current,discord:{webhook},updatedAt:new Date().toISOString()}));
}

export async function setTelegram(userId:string,token:string,chatId:string){
 const encrypted=encryptSecret(telegramSchema.parse(token));
 const chat=chatSchema.parse(chatId);
 await updateDoc(userId,current=>({...current,telegram:{token:encrypted,chatId:chat},updatedAt:new Date().toISOString()}));
}

export async function deleteIntegration(userId:string,channel:Channel){
 await updateDoc(userId,current=>({...current,[channel]:null,updatedAt:new Date().toISOString()}));
}

function allowedGitHubURL(value:string){
 try{
  const url=new URL(value);
  return url.protocol==="https:"&&url.hostname==="github.com"?url.toString():null;
 }catch{
  return null;
 }
}

type DeliveryTask={channel:Channel;run:()=>Promise<Response>};

/**
 * Entrega best-effort a Discord/Telegram. Nunca lanza por fallos de red:
 * registra el resultado por canal para que el usuario pueda diagnosticarlo.
 */
export async function deliverExternalNotification(userId:string,event:{repositoryFullName:string;type:string;title:string;summary:string;url:string}){
 const {getUserPreferences}=await import("@/server/users/preferences");
 const preferences=await getUserPreferences(userId);
 if(!preferences.notifications.discord&&!preferences.notifications.telegram)return [];
 const d=await doc(userId);
 const link=allowedGitHubURL(event.url);
 const message=("RepoRadar · "+event.repositoryFullName+"\n"+event.type+" — "+event.title+"\n"+event.summary+(link?"\n"+link:"")).slice(0,1800);
 const tasks:DeliveryTask[]=[];
 if(preferences.notifications.discord&&d.discord){
  const url=decryptSecret(d.discord.webhook);
  tasks.push({channel:"discord",run:()=>fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({content:message,allowed_mentions:{parse:[]}}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)})});
 }
 if(preferences.notifications.telegram&&d.telegram){
  const token=decryptSecret(d.telegram.token);
  tasks.push({channel:"telegram",run:()=>fetch("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:d.telegram?.chatId,text:message,disable_web_page_preview:true}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)})});
 }
 if(!tasks.length)return [];
 const settled=await Promise.allSettled(tasks.map(task=>task.run().then(response=>{
  if(!response.ok)throw new Error("DELIVERY_REJECTED_"+response.status);
  return response;
 })));
 const at=new Date().toISOString();
 const states:Array<{channel:Channel;state:DeliveryState}>=[];
 const results:Array<{channel:Channel;ok:boolean}>=[];
 settled.forEach((result,index)=>{
  const channel=tasks[index].channel;
  if(result.status==="fulfilled"){
   states.push({channel,state:{at,ok:true}});
   results.push({channel,ok:true});
  }else{
   const reason=result.reason instanceof Error&&result.reason.message.startsWith("DELIVERY_REJECTED_")?result.reason.message.toLowerCase():"delivery_failed";
   states.push({channel,state:{at,ok:false,error:reason}});
   results.push({channel,ok:false});
  }
 });
 await updateDoc(userId,current=>{
  const lastDelivery={...(current.lastDelivery??{})};
  for(const item of states)lastDelivery[item.channel]=item.state;
  return {...current,lastDelivery,updatedAt:at};
 }).catch(()=>undefined);
 return results;
}
