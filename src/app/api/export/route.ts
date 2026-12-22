import {requireSession} from "@/server/auth/session";
import {profilePath} from "@/server/data/paths";
import {readPrivateJson} from "@/server/storage/blob";
import {listTrackedRepositories} from "@/server/repositories/store";
import {listActivityEvents} from "@/server/events/store";
import {listCollections} from "@/server/collections/store";
import {getUserPreferences} from "@/server/users/preferences";
import {getPrivateProfilePublication} from "@/server/community/store";
import {integrationStatus} from "@/server/notifications/integrations";
import type {UserProfile} from "@/server/users/store";
import {jsonError} from "@/server/http/responses";

export const runtime="nodejs";

/**
 * Exportación de los datos privados del usuario autenticado.
 * Omite tokens cifrados, secretos de integraciones y claves criptográficas.
 */
export async function GET(){
 try{
  const {userId}=await requireSession();
  const [profile,preferences,repositories,events,collections,publicProfile,integrations]=await Promise.all([
   readPrivateJson<UserProfile>(profilePath(userId)),
   getUserPreferences(userId),
   listTrackedRepositories(userId),
   listActivityEvents(userId,50000),
   listCollections(userId),
   getPrivateProfilePublication(userId),
   integrationStatus(userId),
  ]);
  if(!profile)return Response.json({error:"not_found"},{status:404});
  const payload={
   formatVersion:1,
   exportedAt:new Date().toISOString(),
   user:{id:profile.userId,github:{id:profile.github.id,login:profile.github.login,name:profile.github.name,avatarUrl:profile.github.avatarUrl,htmlUrl:profile.github.htmlUrl}},
   preferences,
   repositories,
   events,
   collections,
   publicProfile,
   integrations,
  };
  return new Response(JSON.stringify(payload,null,2),{
   status:200,
   headers:{
    "Content-Type":"application/json; charset=utf-8",
    "Content-Disposition":'attachment; filename="reporadar-export.json"',
    "Cache-Control":"private, no-store",
   },
  });
 }catch(e){return jsonError(e);}
}
