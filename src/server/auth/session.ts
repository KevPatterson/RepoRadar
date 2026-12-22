import "server-only";
import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {cookies} from "next/headers";
import {env} from "@/lib/env";
import {profilePath} from "@/server/data/paths";
import {readPrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
const COOKIE="rr_session",STATE="rr_oauth_state",TTL=86400;
function secret(){if(!env.SESSION_SECRET||Buffer.byteLength(env.SESSION_SECRET)<32)throw new Error("SESSION_SECRET must contain at least 32 bytes");return env.SESSION_SECRET;}
function sign(value:string){return createHmac("sha256",secret()).update(value).digest("base64url");}
function sameValue(a:string,b:string){const left=Buffer.from(a),right=Buffer.from(b);return left.length===right.length&&timingSafeEqual(left,right);}
export function createSessionToken(userId:string,version:number){const payload=Buffer.from(JSON.stringify({sub:userId,v:version,iat:Date.now(),exp:Date.now()+TTL*1000})).toString("base64url");return payload+"."+sign(payload);}
export function createOAuthState(){return randomBytes(32).toString("base64url");}
export async function setOAuthStateCookie(value:string){(await cookies()).set(STATE,value,{httpOnly:true,secure:env.NEXT_PUBLIC_APP_URL.startsWith("https://"),sameSite:"lax",path:"/",maxAge:600});}
export async function consumeOAuthStateCookie(value:string){const jar=await cookies(),saved=jar.get(STATE)?.value;jar.delete(STATE);return Boolean(saved&&value&&sameValue(saved,value));}
async function getSignedPayload(){const token=(await cookies()).get(COOKIE)?.value;if(!token)return null;const [payload,signature,...extra]=token.split(".");if(!payload||!signature||extra.length)return null;const expected=Buffer.from(sign(payload)),actual=Buffer.from(signature);if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;try{const value=JSON.parse(Buffer.from(payload,"base64url").toString("utf8")) as {sub:string;v:number;iat:number;exp:number};if(typeof value.sub!=="string"||!Number.isInteger(value.v)||value.exp<Date.now()||value.iat>Date.now()+60000)return null;return value;}catch{return null;}}
export async function getSession(){const value=await getSignedPayload();if(!value)return null;const profile=await readPrivateJson<UserProfile>(profilePath(value.sub));if(!profile||profile.sessionVersion!==value.v)return null;return {userId:value.sub};}
export async function requireSession(){const session=await getSession();if(!session)throw new Error("UNAUTHENTICATED");return session;}
export async function setSessionCookie(token:string){(await cookies()).set(COOKIE,token,{httpOnly:true,secure:env.NEXT_PUBLIC_APP_URL.startsWith("https://"),sameSite:"lax",path:"/",maxAge:TTL});}
export async function clearSessionCookie(){(await cookies()).delete(COOKIE);}
/**
 * Protección CSRF para operaciones que cambian estado.
 * Acepta Origin válido o, si el navegador no lo envía, Sec-Fetch-Site same-origin.
 */
export function assertSameOrigin(request:Request){
 const origin=request.headers.get("origin");
 if(origin){
  let valid=false;
  try{valid=new URL(origin).origin===new URL(env.NEXT_PUBLIC_APP_URL).origin;}catch{valid=false;}
  if(!valid)throw new Error("INVALID_ORIGIN");
  return;
 }
 if(request.headers.get("sec-fetch-site")==="same-origin")return;
 throw new Error("INVALID_ORIGIN");
}
