import "server-only";
import {DATA_SCHEMA_VERSION} from "@/lib/constants";
import {STORAGE_PREFIX} from "@/lib/constants";
import {installationUsersPath} from "@/server/data/paths";
import {listPrivateObjects,mutatePrivateJson,readPrivateJson,upsertPrivateJson} from "@/server/storage/blob";
function rootInstallationIndexPrefix(){return STORAGE_PREFIX+"/installation-index/";}

export type InstallationIndex={
 schemaVersion:number;
 installationId:number;
 userIds:string[];
 updatedAt:string;
};

function assertInstallationId(id:number){
 if(!Number.isSafeInteger(id)||id<=0)throw new Error("INVALID_INSTALLATION_ID");
}

export async function linkInstallationToUser(installationId:number,userId:string){
 assertInstallationId(installationId);
 const now=new Date().toISOString();
 const index=await upsertPrivateJson<InstallationIndex>(
  installationUsersPath(installationId),
  ()=>({schemaVersion:DATA_SCHEMA_VERSION,installationId,userIds:[userId],updatedAt:now}),
  current=>({
   ...current,
   userIds:current.userIds.includes(userId)?current.userIds:[...current.userIds,userId],
   updatedAt:now,
  }),
 );
 return index;
}

export async function unlinkInstallationFromUser(installationId:number,userId:string){
 assertInstallationId(installationId);
 const path=installationUsersPath(installationId);
 const existing=await readPrivateJson<InstallationIndex>(path);
 if(!existing||!existing.userIds.includes(userId))return false;
 await mutatePrivateJson<InstallationIndex>(path,current=>({
  ...current,
  userIds:current.userIds.filter(id=>id!==userId),
  updatedAt:new Date().toISOString(),
 }));
 return true;
}

/**
 * Desvincula al usuario de todos los índices de instalación conocidos.
 * Se usa al desconectar GitHub o eliminar la cuenta.
 */
export async function unlinkUserFromAllInstallations(userId:string){
 const page=await listPrivateObjects(rootInstallationIndexPrefix(),10000);
 let changed=0;
 for(const item of page.blobs){
  const match=/^rr\/v1\/installation-index\/([^/]+)\.json$/.exec(item.pathname);
  if(!match)continue;
  const installationId=Number(match[1]);
  if(!Number.isSafeInteger(installationId)||installationId<=0)continue;
  if(await unlinkInstallationFromUser(installationId,userId))changed++;
 }
 return changed;
}

export async function listUsersForInstallation(installationId:number):Promise<string[]>{
 assertInstallationId(installationId);
 const index=await readPrivateJson<InstallationIndex>(installationUsersPath(installationId));
 if(!index||index.installationId!==installationId)return [];
 return index.userIds.filter(id=>typeof id==="string"&&id.length>0);
}
