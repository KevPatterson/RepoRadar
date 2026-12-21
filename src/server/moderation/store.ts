import "server-only";
import {createHmac,randomUUID} from "node:crypto";
import {z} from "zod";
import {env} from "@/lib/env";
import {moderationReportPath,moderationReportPrefix} from "@/server/data/paths";
import {createPrivateJson,inspectPrivateObject,listPrivateObjects,readPrivateJson,updatePrivateJson} from "@/server/storage/blob";
const schema=z.object({targetKind:z.enum(["profile","collection","project"]),targetId:z.string().regex(/^[A-Za-z0-9._-]{1,160}$/),reason:z.enum(["spam","misleading","abusive","privacy","other"]),details:z.string().max(500).default("")});
export type Report={reportId:string;targetKind:string;targetId:string;reason:string;details:string;createdAt:string;status:"open"|"reviewed"|"dismissed"};
export async function createReport(raw:unknown,ip:string){const input=schema.parse(raw);if(!env.SESSION_SECRET)throw new Error("REPORTING_NOT_CONFIGURED");const day=new Date().toISOString().slice(0,10),hash=createHmac("sha256",env.SESSION_SECRET).update(day+":"+ip).digest("hex"),rate="rr/v1/moderation/rate/"+day+"-"+hash+".json";const old=await readPrivateJson<{count:number}>(rate);if((old?.count??0)>=5)throw new Error("REPORT_RATE_LIMITED");if(old){const meta=await inspectPrivateObject(rate);await updatePrivateJson(rate,{count:old.count+1},meta.etag);}else await createPrivateJson(rate,{count:1});const report:Report={...input,reportId:randomUUID(),createdAt:new Date().toISOString(),status:"open"};await createPrivateJson(moderationReportPath(report.reportId),report);return {accepted:true};}
export async function listReports(){const page=await listPrivateObjects(moderationReportPrefix(),5000);const rows=await Promise.all(page.blobs.map(x=>readPrivateJson<Report>(x.pathname)));return rows.filter((x):x is Report=>Boolean(x)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));}
export async function updateReport(id:string,status:"reviewed"|"dismissed"){const path=moderationReportPath(id),old=await readPrivateJson<Report>(path);if(!old)return false;const meta=await inspectPrivateObject(path);await updatePrivateJson(path,{...old,status},meta.etag);return true;}
