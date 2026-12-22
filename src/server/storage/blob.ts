import "server-only";
import {del,get,head,list,put} from "@vercel/blob";
import {env} from "@/lib/env";
import {assertPrivateBlobPath,assertPrivateBlobPrefix} from "./blob-path";

function configured(){
 if(!(process.env.VERCEL_OIDC_TOKEN&&env.BLOB_STORE_ID)&&!env.BLOB_READ_WRITE_TOKEN)throw new Error("Private Blob storage is not configured");
}
function json(value:unknown){
 const text=JSON.stringify(value);
 if(text===undefined)throw new Error("Value is not serializable");
 return text;
}
export async function createPrivateJson(path:string,value:unknown){
 configured();
 return put(assertPrivateBlobPath(path),json(value),{access:"private",addRandomSuffix:false,contentType:"application/json"});
}
export async function updatePrivateJson(path:string,value:unknown,etag:string){
 configured();
 if(!etag)throw new Error("Current ETag required");
 return put(assertPrivateBlobPath(path),json(value),{access:"private",addRandomSuffix:false,allowOverwrite:true,contentType:"application/json",ifMatch:etag});
}
export async function readPrivateJsonWithEtag<T>(path:string):Promise<{value:T;etag:string}|null>{
 configured();
 const item=await get(assertPrivateBlobPath(path),{access:"private",useCache:false});
 if(!item)return null;
 if(item.statusCode!==200||!item.stream)throw new Error("Private Blob read failed");
 const value=JSON.parse(await new Response(item.stream).text()) as T;
 return {value,etag:item.blob.etag};
}
export async function readPrivateJson<T>(path:string):Promise<T|null>{
 const result=await readPrivateJsonWithEtag<T>(path);
 return result?result.value:null;
}
export async function listPrivateObjects(prefix:string,maxObjects=10000){
 configured();
 const safe=assertPrivateBlobPrefix(prefix);
 const blobs=[];
 let cursor:string|undefined;
 do{
  const page=await list({prefix:safe,cursor,limit:1000});
  blobs.push(...page.blobs);
  cursor=page.cursor;
  if(blobs.length>maxObjects)throw new Error("Blob listing limit exceeded");
  if(page.hasMore&&!cursor)throw new Error("Blob listing cursor missing");
 }while(cursor);
 return {blobs,hasMore:false};
}
export async function deletePrivateObject(path:string|string[]){
 configured();
 const target=Array.isArray(path)?path.map(assertPrivateBlobPath):assertPrivateBlobPath(path);
 return del(target);
}
export async function inspectPrivateObject(path:string){
 configured();
 return head(assertPrivateBlobPath(path));
}
/**
 * Mutación optimista sobre un documento JSON existente.
 * Lee contenido y ETag en la misma respuesta y reintenta ante conflictos de escritura.
 */
export async function mutatePrivateJson<T>(path:string,mutate:(current:T)=>T|Promise<T>,attempts=4):Promise<T>{
 let lastError:unknown;
 for(let i=0;i<attempts;i++){
  const current=await readPrivateJsonWithEtag<T>(path);
  if(!current)throw new Error("PRIVATE_OBJECT_NOT_FOUND");
  const next=await mutate(current.value);
  try{
   await updatePrivateJson(path,next,current.etag);
   return next;
  }catch(error){
   lastError=error;
  }
 }
 throw lastError instanceof Error?lastError:new Error("PRIVATE_OBJECT_CONFLICT");
}
/**
 * Crea el documento si no existe o lo actualiza con control de concurrencia.
 * Si dos escritores intentan crear a la vez, el perdedor reintenta como actualización.
 */
export async function upsertPrivateJson<T>(path:string,create:()=>T,update:(current:T)=>T|Promise<T>,attempts=4):Promise<T>{
 let lastError:unknown;
 for(let i=0;i<attempts;i++){
  const existing=await readPrivateJsonWithEtag<T>(path);
  if(!existing){
   const next=create();
   try{
    await createPrivateJson(path,next);
    return next;
   }catch(error){
    lastError=error;
    const again=await readPrivateJson<T>(path);
    if(again===null)throw error;
    continue;
   }
  }
  const next=await update(existing.value);
  try{
   await updatePrivateJson(path,next,existing.etag);
   return next;
  }catch(error){
   lastError=error;
  }
 }
 throw lastError instanceof Error?lastError:new Error("PRIVATE_OBJECT_CONFLICT");
}
