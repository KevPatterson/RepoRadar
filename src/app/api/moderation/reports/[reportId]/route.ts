import {NextRequest} from "next/server";
import {z} from "zod";
import {env} from "@/lib/env";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {profilePath} from "@/server/data/paths";
import {readPrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
import {updateReport} from "@/server/moderation/store";
export const runtime="nodejs";
export async function PATCH(request:NextRequest,context:{params:Promise<{reportId:string}>}){try{assertSameOrigin(request);const {userId}=await requireSession();const profile=await readPrivateJson<UserProfile>(profilePath(userId));const allowed=(env.MODERATOR_GITHUB_IDS??"").split(",").map(x=>x.trim()).filter(Boolean);if(!profile||!allowed.includes(String(profile.github.id)))return Response.json({error:"forbidden"},{status:403});const status=z.object({status:z.enum(["reviewed","dismissed"])}).parse(await request.json()).status;const ok=await updateReport((await context.params).reportId,status);return Response.json({ok},{status:ok?200:404});}catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400}):Response.json({error:"request_failed"},{status:500});}}
