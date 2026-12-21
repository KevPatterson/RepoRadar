import {requireSession} from "@/server/auth/session";
import {profilePath} from "@/server/data/paths";
import {readPrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function GET(){try{const {userId}=await requireSession();const profile=await readPrivateJson<UserProfile>(profilePath(userId));if(!profile)return Response.json({error:"not_found"},{status:404});return Response.json({user:{id:profile.userId,github:profile.github}});}catch(e){return jsonError(e);}}
