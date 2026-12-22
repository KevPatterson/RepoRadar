import {NextRequest} from "next/server";
import {assertSameOrigin,clearSessionCookie,requireSession} from "@/server/auth/session";
import {disconnectGitHubUser} from "@/server/github/connections";
import {unlinkUserFromAllInstallations} from "@/server/github/install-index";
import {profilePath,publicProjectionPrefix,userIndexPath,userPrefix,identityIndexPath} from "@/server/data/paths";
import {deletePrivateObject,listPrivateObjects,readPrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
import {jsonError} from "@/server/http/responses";

export const runtime="nodejs";

const OWNER_KINDS=["profiles","collections","projects"] as const;

async function deleteOwnedPublicProjections(userId:string){
 for(const kind of OWNER_KINDS){
  const page=await listPrivateObjects(publicProjectionPrefix(kind),5000);
  for(const item of page.blobs){
   try{
    const value=await readPrivateJson<{ownerUserId?:string}>(item.pathname);
    if(value?.ownerUserId===userId)await deletePrivateObject(item.pathname);
   }catch{
    // Un objeto ilegible no debe impedir la eliminación del resto.
   }
  }
 }
}

async function deleteUserBlobs(userId:string){
 const page=await listPrivateObjects(userPrefix(userId),50000);
 const paths=page.blobs.map(item=>item.pathname);
 for(let i=0;i<paths.length;i+=100)await deletePrivateObject(paths.slice(i,i+100)).catch(()=>undefined);
}

/**
 * Elimina la cuenta y todos sus datos: revoca el token si es posible,
 * retira publicaciones, borra índices, conexiones y documentos privados,
 * e invalida la sesión.
 */
export async function POST(request:NextRequest){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const profile=await readPrivateJson<UserProfile>(profilePath(userId));
  await disconnectGitHubUser(userId).catch(()=>undefined);
  await unlinkUserFromAllInstallations(userId).catch(()=>undefined);
  await deleteOwnedPublicProjections(userId);
  if(profile){
   await deletePrivateObject(identityIndexPath(profile.github.id)).catch(()=>undefined);
  }
  await deletePrivateObject(userIndexPath(userId)).catch(()=>undefined);
  await deleteUserBlobs(userId);
  await clearSessionCookie();
  return Response.json({ok:true},{headers:{"Cache-Control":"no-store"}});
 }catch(e){return jsonError(e);}
}
