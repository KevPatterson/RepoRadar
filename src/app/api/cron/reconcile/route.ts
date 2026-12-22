import {randomUUID,timingSafeEqual} from "node:crypto";
import {NextRequest} from "next/server";
import {env} from "@/lib/env";
import {deletePrivateObject,listPrivateObjects,readPrivateJson,upsertPrivateJson} from "@/server/storage/blob";
import {reconcileUserRepositories} from "@/server/sync/service";
export const runtime="nodejs";export const maxDuration=60;
type Lease={owner:string;expiresAt:string};
function valid(candidate:string|null){const secret=env.CRON_SECRET??env.SCHEDULE_SECRET;if(!secret||!candidate)return false;const a=Buffer.from(candidate),b=Buffer.from(secret);return a.length===b.length&&timingSafeEqual(a,b);}
async function acquire(){
 const path="rr/v1/system/reconcile-lock.json",owner=randomUUID();
 const next:Lease={owner,expiresAt:new Date(Date.now()+240000).toISOString()};
 try{
  await upsertPrivateJson<Lease>(
   path,
   ()=>next,
   current=>{
    if(Date.parse(current.expiresAt)>Date.now())throw new Error("RECONCILE_LOCK_BUSY");
    return next;
   },
  );
  return {path,owner};
 }catch{
  return null;
 }
}
async function release(lock:{path:string;owner:string}){
 const current=await readPrivateJson<Lease>(lock.path).catch(()=>null);
 if(current?.owner===lock.owner)await deletePrivateObject(lock.path).catch(()=>undefined);
}
export async function GET(request:NextRequest){
 const auth=request.headers.get("authorization")?.replace(/^Bearer\s+/i,"")??null;
 if(!valid(auth))return Response.json({error:"unauthorized"},{status:401,headers:{"Cache-Control":"no-store"}});
 const lock=await acquire();
 if(!lock)return Response.json({ok:true,skipped:"already_running"},{status:202,headers:{"Cache-Control":"no-store"}});
 try{
  const page=await listPrivateObjects("rr/v1/users/",10000);
  const users=[...new Set(page.blobs.map(x=>/^rr\/v1\/users\/([^/]+)\/profile\.json$/.exec(x.pathname)?.[1]??"").filter(Boolean))].sort();
  if(!users.length)return Response.json({ok:true,usersSeen:0},{headers:{"Cache-Control":"no-store"}});
  const cursorPath="rr/v1/system/reconcile-cursor.json";
  const cursor=await readPrivateJson<{next:number}>(cursorPath).catch(()=>null);
  const start=(cursor?.next??0)%users.length;
  let scanned=0,processed=0;const results=[];
  for(let i=0;i<users.length&&processed<5;i++){
   const id=users[(start+i)%users.length];
   const rows=await reconcileUserRepositories(id,Math.min(2,5-processed));
   scanned++;processed+=rows.length;
   if(rows.length)results.push({userId:id,rows});
  }
  const next={next:(start+scanned)%users.length};
  await upsertPrivateJson(cursorPath,()=>next,()=>next).catch(()=>undefined);
  return Response.json({ok:true,usersSeen:users.length,usersScanned:scanned,repositoriesProcessed:processed,results},{headers:{"Cache-Control":"no-store"}});
 }catch{
  return Response.json({error:"reconciliation_failed"},{status:500,headers:{"Cache-Control":"no-store"}});
 }finally{await release(lock);}
}
