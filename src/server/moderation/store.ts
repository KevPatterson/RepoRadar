import "server-only";
import {createHmac,randomUUID} from "node:crypto";
import {z} from "zod";
import {env} from "@/lib/env";
import {moderationReportPath,moderationReportPrefix} from "@/server/data/paths";
import {createPrivateJson,listPrivateObjects,mutatePrivateJson,readPrivateJson,upsertPrivateJson} from "@/server/storage/blob";
const schema=z.object({targetKind:z.enum(["profile","collection","project"]),targetId:z.string().regex(/^[A-Za-z0-9._-]{1,160}$/),reason:z.enum(["spam","misleading","abusive","privacy","other"]),details:z.string().max(500).default("")});
export type Report={reportId:string;targetKind:string;targetId:string;reason:string;details:string;createdAt:string;status:"open"|"reviewed"|"dismissed"};
export async function createReport(raw:unknown,ip:string){
 const input=schema.parse(raw);
 if(!env.SESSION_SECRET)throw new Error("REPORTING_NOT_CONFIGURED");
 const day=new Date().toISOString().slice(0,10),hash=createHmac("sha256",env.SESSION_SECRET).update(day+":"+ip).digest("hex"),rate="rr/v1/moderation/rate/"+day+"-"+hash+".json";
 try{
  await upsertPrivateJson<{count:number}>(
   rate,
   ()=>({count:1}),
   current=>{
    if(current.count>=5)throw new Error("REPORT_RATE_LIMITED");
    return {count:current.count+1};
   },
  );
 }catch(error){
  if(error instanceof Error&&error.message==="REPORT_RATE_LIMITED")throw error;
  throw new Error("REPORT_RATE_LIMIT_UNAVAILABLE");
 }
 const report:Report={...input,reportId:randomUUID(),createdAt:new Date().toISOString(),status:"open"};
 await createPrivateJson(moderationReportPath(report.reportId),report);
 return {accepted:true};
}
export async function listReports(){
 const page=await listPrivateObjects(moderationReportPrefix(),5000);
 const settled=await Promise.allSettled(page.blobs.map(x=>readPrivateJson<Report>(x.pathname)));
 const rows:Report[]=[];
 for(const item of settled)if(item.status==="fulfilled"&&item.value)rows.push(item.value);
 return rows.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export async function updateReport(id:string,status:"reviewed"|"dismissed"){
 const path=moderationReportPath(id);
 const old=await readPrivateJson<Report>(path);
 if(!old)return false;
 await mutatePrivateJson<Report>(path,current=>({...current,status}));
 return true;
}
