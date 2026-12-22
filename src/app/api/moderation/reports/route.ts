import {env} from "@/lib/env";
import {requireSession} from "@/server/auth/session";
import {profilePath} from "@/server/data/paths";
import {readPrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
import {listReports} from "@/server/moderation/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function GET(){
 try{
  const {userId}=await requireSession();
  const profile=await readPrivateJson<UserProfile>(profilePath(userId));
  const allowed=(env.MODERATOR_GITHUB_IDS??"").split(",").map(x=>x.trim()).filter(Boolean);
  if(!profile||!allowed.includes(String(profile.github.id)))return Response.json({error:"forbidden"},{status:403,headers:{"Cache-Control":"no-store"}});
  return Response.json({reports:await listReports()},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return jsonError(e);}
}
