import "server-only";
const ROOT="rr/v1";
const SEGMENT=/^[A-Za-z0-9._-]{1,160}$/;
function validate(path:string){if(typeof path!=="string"||path.length>700||path.includes("\\")||path.includes("\0")||/%2e|%2f|%5c/i.test(path))throw new Error("Invalid private Blob path");const parts=path.split("/");if(parts[0]!=="rr"||parts[1]!=="v1"||parts.length<3||parts.some(x=>!SEGMENT.test(x)||x==="."||x===".."))throw new Error("Private Blob path must stay under rr/v1");return path;}
export function assertPrivateBlobPath(path:string){return validate(path);}
export function assertPrivateBlobPrefix(prefix:string){const value=prefix.endsWith("/")?prefix.slice(0,-1):prefix;validate(value);return value+"/";}
