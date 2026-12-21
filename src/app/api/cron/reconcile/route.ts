import {randomUUID,timingSafeEqual} from "node:crypto";
import {NextRequest} from "next/server";
import {env} from "@/lib/env";
import {listPrivateObjects,createPrivateJson,readPrivateJson,inspectPrivateObject,updatePrivateJson,deletePrivateObject} from "@/server/storage/blob";
import {reconcileUserRepositories} from "@/server/sync/service";
export const runtime="nodejs";export const maxDuration=60;
type Lease={owner:string;expiresAt:string};
function valid(candidate:string|null){const secret=env.CRON_SECRET??env.SCHEDULE_SECRET;if(!secret||!candidate)return false;const a=Buffer.from(candidate),b=Buffer.from(secret);return a.length===b.length&&timingSafeEqual(a,b);}
async function acquire(){const path="rr/v1/system/reconcile-lock.json",current=await readPrivateJson<Lease>(path);if(current&&Date.parse(current.expiresAt)>Date.now())return null;const next={owner:randomUUID(),expiresAt:new Date(Date.now()+240000).toISOString()};if(!current){try{await createPrivateJson(path,next);return {path,owner:next.owner};}catch{return null;}}const meta=await inspectPrivateObject(path);try{await updatePrivateJson(path,next,meta.etag);return {path,owner:next.owner};}catch{return null;}}
async function release(lock:{path:string;owner:string}){const current=await readPrivateJson<Lease>(lock.path);if(current?.owner===lock.owner)await deletePrivateObject(lock.path).catch(()=>undefined);}
export async function GET(request:NextRequest){const auth=request.headers.get("authorization")?.replace(/^Bearer\s+/i,"")??null;if(!valid(auth))return Response.json({error:"unauthorized"},{status:401});const lock=await acquire();if(!lock)return Response.json({ok:true,skipped:"already_running"},{status:202});try{
 const page=await listPrivateObjects("rr/v1/users/",10000);const users=[...new Set(page.blobs.map(x=>/^rr\/v1\/users\/([^/]+)\/profile\.json$/.exec(x.pathname)?.[1]??"").filter(Boolean))].sort();if(!users.length)return Response.json({ok:true,usersSeen:0});
 const cursorPath="rr/v1/system/reconcile-cursor.json",cursor=await readPrivateJson<{next:number}>(cursorPath),start=(cursor?.next??0)%users.length;let scanned=0,processed=0;const results=[];
 for(let i=0;i<users.length&&processed<5;i++){const id=users[(start+i)%users.length];const rows=await reconcileUserRepositories(id,Math.min(2,5-processed));scanned++;processed+=rows.length;if(rows.length)results.push({userId:id,rows});}
 const next={next:(start+scanned)%users.length},old=await readPrivateJson(cursorPath);if(old){const meta=await inspectPrivateObject(cursorPath);await updatePrivateJson(cursorPath,next,meta.etag);}else await createPrivateJson(cursorPath,next);
 return Response.json({ok:true,usersSeen:users.length,usersScanned:scanned,repositoriesProcessed:processed,results});
 }catch{return Response.json({error:"reconciliation_failed"},{status:500});}finally{await release(lock);}}
