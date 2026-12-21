import {NextRequest} from "next/server";
import {assertSameOrigin,clearSessionCookie,requireSession} from "@/server/auth/session";
import {profilePath} from "@/server/data/paths";
import {inspectPrivateObject,readPrivateJson,updatePrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function POST(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();const path=profilePath(userId);const profile=await readPrivateJson<UserProfile>(path);if(profile){const meta=await inspectPrivateObject(path);await updatePrivateJson(path,{...profile,sessionVersion:profile.sessionVersion+1,updatedAt:new Date().toISOString()},meta.etag);}await clearSessionCookie();return Response.json({ok:true});}catch(e){return jsonError(e);}}
