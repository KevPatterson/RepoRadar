import "server-only";
import {del,get,head,list,put} from "@vercel/blob";
import {env} from "@/lib/env";
import {assertPrivateBlobPath,assertPrivateBlobPrefix} from "./blob-path";
function configured(){if(!(process.env.VERCEL_OIDC_TOKEN&&env.BLOB_STORE_ID)&&!env.BLOB_READ_WRITE_TOKEN)throw new Error("Private Blob storage is not configured");}
function json(value:unknown){const text=JSON.stringify(value);if(text===undefined)throw new Error("Value is not serializable");return text;}
export async function createPrivateJson(path:string,value:unknown){configured();return put(assertPrivateBlobPath(path),json(value),{access:"private",addRandomSuffix:false,contentType:"application/json"});}
export async function updatePrivateJson(path:string,value:unknown,etag:string){configured();if(!etag)throw new Error("Current ETag required");return put(assertPrivateBlobPath(path),json(value),{access:"private",addRandomSuffix:false,allowOverwrite:true,contentType:"application/json",ifMatch:etag});}
export async function readPrivateJson<T>(path:string):Promise<T|null>{configured();const item=await get(assertPrivateBlobPath(path),{access:"private",useCache:false});if(!item)return null;if(item.statusCode!==200||!item.stream)throw new Error("Private Blob read failed");return JSON.parse(await new Response(item.stream).text()) as T;}
export async function listPrivateObjects(prefix:string,maxObjects=10000){configured();const safe=assertPrivateBlobPrefix(prefix);const blobs=[];let cursor:string|undefined;do{const page=await list({prefix:safe,cursor,limit:1000});blobs.push(...page.blobs);cursor=page.cursor;if(blobs.length>maxObjects)throw new Error("Blob listing limit exceeded");if(page.hasMore&&!cursor)throw new Error("Blob listing cursor missing");}while(cursor);return {blobs,hasMore:false};}
export async function deletePrivateObject(path:string){configured();return del(assertPrivateBlobPath(path));}
export async function inspectPrivateObject(path:string){configured();return head(assertPrivateBlobPath(path));}
