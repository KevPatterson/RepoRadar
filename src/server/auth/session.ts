import "server-only";
import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {cookies,headers} from "next/headers";
import {env} from "@/lib/env";
import {profilePath} from "@/server/data/paths";
import {readPrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
const COOKIE="rr_session",STATE="rr_oauth_state",TTL=86400;
function secret(){if(!env.SESSION_SECRET||Buffer.byteLength(env.SESSION_SECRET)<32)throw new Error("SESSION_SECRET must contain at least 32 bytes");return env.SESSION_SECRET;}
function sign(value:string){return createHmac("sha256",secret()).update(value).digest("base64url");}
export function createSessionToken(userId:string,sessionVersion:number){const payload=Buffer.from(JSON.stringify({sub:userId,v:sessionVersion,iat:Date.now(),exp:Date.now()+TTL*1000})).toString("base64url");return payload+"."+sign(payload);}
export function createOAuthState(){return randomBytes(32).toString("base64url");}
export async function setOAuthStateCookie(value:string){(await cookies()).set(STATE,value,{httpOnly:true,secure:env.NEXT_PUBLIC_APP_URL.startsWith("https://"),sameSite:"lax",path:"/",maxAge:600});}
export async function consumeOAuthStateCookie(candidate:string){const jar=await cookies();const stored=jar.get(STATE)?.value;jar.delete(STATE);return Boolean(stored&&stored===candidate);}
async function readSession(){const token=(await cookies()).get(COOKIE)?.value;if(!token)return null;const [payload,signature,...extra]=token.split(".");if(!payload||!signature||extra.length)return null;const expected=Buffer.from(sign(payload));const provided=Buffer.from(signature);if(expected.length!==provided.length||!timingSafeEqual(expected,provided))return null;try{const data=JSON.parse(Buffer.from(payload,"base64url").toString("utf8")) as {sub:string;v:number;iat:number;exp:number};if(typeof data.sub!=="string"||!Number.isInteger(data.v)||data.exp<Date.now()||data.iat>Date.now()+60000)return null;return data;}catch{return null;}}
export async function getSession(){const data=await readSession();if(!data)return null;const profile=await readPrivateJson<UserProfile>(profilePath(data.sub));if(!profile||profile.sessionVersion!==data.v)return null;return {userId:data.sub};}
export async function requireSession(){const session=await getSession();if(!session)throw new Error("UNAUTHENTICATED");return session;}
export async function setSessionCookie(token:string){(await cookies()).set(COOKIE,token,{httpOnly:true,secure:env.NEXT_PUBLIC_APP_URL.startsWith("https://"),sameSite:"lax",path:"/",maxAge:TTL});}
export async function clearSessionCookie(){(await cookies()).delete(COOKIE);}
export function assertSameOrigin(request:Request){const origin=request.headers.get("origin");if(!origin)throw new Error("INVALID_ORIGIN");try{if(new URL(origin).origin!==new URL(env.NEXT_PUBLIC_APP_URL).origin)throw new Error("INVALID_ORIGIN");}catch{throw new Error("INVALID_ORIGIN");}}
