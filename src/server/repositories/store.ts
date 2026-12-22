import "server-only";
import {DATA_SCHEMA_VERSION} from "@/lib/constants";
import {repositoryPath,repositoryPrefix} from "@/server/data/paths";
import {deletePrivateObject,mutatePrivateJson,readPrivateJson,upsertPrivateJson,listPrivateObjects} from "@/server/storage/blob";
import type {ActivityEventType} from "@/server/events/types";

export type GitHubRepositorySnapshot={
 id:number;
 full_name:string;
 description:string|null;
 private:boolean;
 html_url:string;
 language:string|null;
 stargazers_count:number;
 forks_count:number;
 open_issues_count:number;
 default_branch:string;
 pushed_at:string|null;
 archived:boolean;
 disabled:boolean;
 owner:{login:string};
};

export type TrackedRepository={
 schemaVersion:number;
 userId:string;
 repositoryId:number;
 fullName:string;
 ownerLogin:string;
 htmlUrl:string;
 description:string|null;
 isPrivate:boolean;
 language:string|null;
 stars:number;
 forks:number;
 openIssues:number;
 defaultBranch:string;
 archived:boolean;
 disabled:boolean;
 githubPushedAt:string|null;
 installationId:number;
 tracking:boolean;
 favorite:boolean;
 tags:string[];
 note:string|null;
 mutedEventTypes:ActivityEventType[];
 lastCommitSha:string|null;
 lastReleaseId:number|null;
 lastTagName:string|null;
 lastCheckedAt:string|null;
 lastSuccessfulAt:string|null;
 nextEligibleAt:string|null;
 lastError:string|null;
 createdAt:string;
 updatedAt:string;
};

function assertRepositoryId(value:number){
 if(!Number.isSafeInteger(value)||value<=0)throw new Error("INVALID_REPOSITORY_ID");
}
function assertInstallationId(value:number){
 if(!Number.isSafeInteger(value)||value<=0)throw new Error("INVALID_INSTALLATION_ID");
}
function metadataFrom(repo:GitHubRepositorySnapshot){
 return {
  fullName:repo.full_name,
  ownerLogin:repo.owner?.login??repo.full_name.split("/")[0]??"",
  htmlUrl:repo.html_url,
  description:repo.description??null,
  isPrivate:Boolean(repo.private),
  language:repo.language??null,
  stars:Number.isFinite(repo.stargazers_count)?repo.stargazers_count:0,
  forks:Number.isFinite(repo.forks_count)?repo.forks_count:0,
  openIssues:Number.isFinite(repo.open_issues_count)?repo.open_issues_count:0,
  defaultBranch:repo.default_branch||"main",
  archived:Boolean(repo.archived),
  disabled:Boolean(repo.disabled),
  githubPushedAt:repo.pushed_at??null,
 };
}

export async function getTrackedRepository(userId:string,repositoryId:number):Promise<TrackedRepository|null>{
 if(!Number.isSafeInteger(repositoryId)||repositoryId<=0)return null;
 const value=await readPrivateJson<TrackedRepository>(repositoryPath(userId,repositoryId));
 if(!value||value.userId!==userId||value.repositoryId!==repositoryId)return null;
 return value;
}

export async function listTrackedRepositories(userId:string):Promise<TrackedRepository[]>{
 const page=await listPrivateObjects(repositoryPrefix(userId));
 const settled=await Promise.allSettled(page.blobs.map(item=>readPrivateJson<TrackedRepository>(item.pathname)));
 const rows:TrackedRepository[]=[];
 for(const item of settled)if(item.status==="fulfilled"&&item.value&&item.value.userId===userId&&Number.isSafeInteger(item.value.repositoryId))rows.push(item.value);
 return rows.sort((a,b)=>a.fullName.localeCompare(b.fullName));
}

export async function saveTrackedRepository(repo:GitHubRepositorySnapshot,userId:string,installationId:number):Promise<TrackedRepository>{
 assertRepositoryId(repo.id);
 assertInstallationId(installationId);
 const now=new Date().toISOString();
 const metadata=metadataFrom(repo);
 const value=await upsertPrivateJson<TrackedRepository>(
  repositoryPath(userId,repo.id),
  ()=>({
   schemaVersion:DATA_SCHEMA_VERSION,
   userId,
   repositoryId:repo.id,
   ...metadata,
   installationId,
   tracking:true,
   favorite:false,
   tags:[],
   note:null,
   mutedEventTypes:[],
   lastCommitSha:null,
   lastReleaseId:null,
   lastTagName:null,
   lastCheckedAt:null,
   lastSuccessfulAt:null,
   nextEligibleAt:null,
   lastError:null,
   createdAt:now,
   updatedAt:now,
  }),
  current=>({
   ...current,
   ...metadata,
   installationId,
   updatedAt:now,
  }),
 );
 return value;
}

export async function updateTrackedRepository(
 userId:string,
 repositoryId:number,
 updater:(current:TrackedRepository)=>TrackedRepository,
):Promise<TrackedRepository>{
 assertRepositoryId(repositoryId);
 return mutatePrivateJson<TrackedRepository>(repositoryPath(userId,repositoryId),current=>{
  if(current.userId!==userId||current.repositoryId!==repositoryId)throw new Error("REPOSITORY_NOT_FOUND");
  const next=updater(current);
  return {
   ...current,
   ...next,
   schemaVersion:current.schemaVersion,
   userId:current.userId,
   repositoryId:current.repositoryId,
   createdAt:current.createdAt,
   updatedAt:next.updatedAt??new Date().toISOString(),
  };
 });
}

export async function deleteTrackedRepository(userId:string,repositoryId:number):Promise<boolean>{
 const current=await getTrackedRepository(userId,repositoryId);
 if(!current)return false;
 await deletePrivateObject(repositoryPath(userId,repositoryId));
 return true;
}

/**
 * Detiene el seguimiento de un conjunto concreto de repositorios
 * (por ejemplo cuando se retiran de la instalación de la GitHub App).
 */
export async function stopTrackingForRepositories(userId:string,repositoryIds:number[],reason:string){
 const targets=new Set(repositoryIds);
 const repos=await listTrackedRepositories(userId);
 let changed=0;
 for(const repo of repos){
  if(!targets.has(repo.repositoryId)||!repo.tracking)continue;
  await updateTrackedRepository(userId,repo.repositoryId,current=>({
   ...current,
   tracking:false,
   lastError:reason,
   updatedAt:new Date().toISOString(),
  }));
  changed++;
 }
 return changed;
}

/**
 * Detiene el seguimiento de todos los repositorios del usuario
 * (por ejemplo al desconectar su cuenta de GitHub).
 */
export async function stopTrackingAll(userId:string,reason:string){
 const repos=await listTrackedRepositories(userId);
 let changed=0;
 for(const repo of repos){
  if(!repo.tracking)continue;
  await updateTrackedRepository(userId,repo.repositoryId,current=>({
   ...current,
   tracking:false,
   lastError:reason,
   updatedAt:new Date().toISOString(),
  }));
  changed++;
 }
 return changed;
}

/**
 * Detiene el seguimiento de los repositorios asociados a una instalación
 * (por ejemplo tras desinstalar la GitHub App o desconectar la cuenta).
 */
export async function stopTrackingForInstallation(userId:string,installationId:number,reason:string){
 const repos=await listTrackedRepositories(userId);
 let changed=0;
 for(const repo of repos){
  if(repo.installationId!==installationId||!repo.tracking)continue;
  await updateTrackedRepository(userId,repo.repositoryId,current=>({
   ...current,
   tracking:false,
   lastError:reason,
   updatedAt:new Date().toISOString(),
  }));
  changed++;
 }
 return changed;
}
