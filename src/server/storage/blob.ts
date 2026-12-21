import "server-only";
import { del, head, list, put } from "@vercel/blob";
import { env } from "@/lib/env";
function assertConfigured(){if(!env.BLOB_READ_WRITE_TOKEN)throw new Error("Private Blob storage is not configured. Set BLOB_READ_WRITE_TOKEN.");}
function assertPath(path:string){if(!path.startsWith("rr/v1/")||path.includes(".."))throw new Error("Invalid storage path.");}
export async function putPrivateJson(pathname:string,value:unknown){assertConfigured();assertPath(pathname);return put(pathname,JSON.stringify(value),{access:"private",addRandomSuffix:false,allowOverwrite:true,contentType:"application/json",token:env.BLOB_READ_WRITE_TOKEN});}
export async function listPrivateObjects(prefix:string){assertConfigured();assertPath(prefix);return list({prefix,token:env.BLOB_READ_WRITE_TOKEN});}
export async function deletePrivateObject(url:string){assertConfigured();if(!url.startsWith("https://"))throw new Error("Invalid Blob URL.");return del(url,{token:env.BLOB_READ_WRITE_TOKEN});}
export async function inspectPrivateObject(url:string){assertConfigured();if(!url.startsWith("https://"))throw new Error("Invalid Blob URL.");return head(url,{token:env.BLOB_READ_WRITE_TOKEN});}
