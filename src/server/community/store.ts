import "server-only";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {collectionPath,profilePath,publicProfilePointerPath,publicProjectionPath,publicProjectionPrefix} from "@/server/data/paths";
import {createPrivateJson,deletePrivateObject,listPrivateObjects,mutatePrivateJson,readPrivateJson,upsertPrivateJson} from "@/server/storage/blob";
import {listTrackedRepositories,type TrackedRepository} from "@/server/repositories/store";
import type {PrivateCollection} from "@/server/collections/store";
import type {UserProfile} from "@/server/users/store";

export type Project={type:"project";publicId:string;ownerUserId:string;ownerLogin:string;repositoryId:number;fullName:string;description:string|null;htmlUrl:string;language:string|null;stars:number;forks:number;defaultBranch:string;lastCheckedAt:string|null;publishedAt:string;updatedAt:string};
export type Collection={type:"collection";publicId:string;ownerUserId:string;ownerLogin:string;title:string;description:string;projects:Array<{publicId:string;fullName:string;description:string|null;htmlUrl:string;language:string|null;stars:number;lastCheckedAt:string|null}>;publishedAt:string;updatedAt:string};
export type Profile={type:"profile";publicId:string;ownerUserId:string;login:string;displayName:string;bio:string;avatarUrl:string;links:Array<{label:string;url:string}>;publishedAt:string;updatedAt:string};

export const profileSchema=z.object({
 displayName:z.string().trim().min(1).max(60),
 bio:z.string().trim().max(280).default(""),
 links:z.array(z.object({label:z.string().trim().min(1).max(24),url:z.string().url().max(300).refine(v=>v.startsWith("https://"))})).max(5).default([]),
});

function project(userId:string,login:string,repo:TrackedRepository,id:string,publishedAt?:string):Project{
 if(repo.isPrivate)throw new Error("PRIVATE_REPOSITORY_CANNOT_BE_PUBLISHED");
 const now=new Date().toISOString();
 return {type:"project",publicId:id,ownerUserId:userId,ownerLogin:login,repositoryId:repo.repositoryId,fullName:repo.fullName,description:repo.description,htmlUrl:repo.htmlUrl,language:repo.language,stars:repo.stars,forks:repo.forks,defaultBranch:repo.defaultBranch,lastCheckedAt:repo.lastSuccessfulAt,publishedAt:publishedAt??now,updatedAt:now};
}

async function readPublicRows<T>(kind:"profiles"|"collections"|"projects"):Promise<Array<{path:string;value:T}>>{
 const page=await listPrivateObjects(publicProjectionPrefix(kind),5000);
 const settled=await Promise.allSettled(page.blobs.map(async item=>({path:item.pathname,value:await readPrivateJson<T>(item.pathname)})));
 const rows:Array<{path:string;value:T}>=[];const seen=new Set<string>();
 for(const result of settled){
  if(result.status!=="fulfilled"||!result.value.value)continue;
  const value=result.value.value as T&{publicId?:string};
  if(value.publicId&&seen.has(value.publicId))continue;
  if(value.publicId)seen.add(value.publicId);
  rows.push({path:result.value.path,value:result.value.value});
 }
 return rows;
}

/**
 * Elimina proyecciones de proyectos del usuario que ya no pertenecen
 * a ninguna colección pública suya. Evita exponer proyectos retirados.
 */
async function pruneOrphanProjects(userId:string){
 const collections=await readPublicRows<Collection>("collections");
 const retained=new Set<string>();
 for(const {value} of collections){
  if(value.ownerUserId!==userId)continue;
  for(const item of value.projects??[])retained.add(item.publicId);
 }
 const projects=await readPublicRows<Project>("projects");
 for(const {path,value} of projects){
  if(value.ownerUserId!==userId)continue;
  if(retained.has(value.publicId))continue;
  await deletePrivateObject(path).catch(()=>undefined);
 }
}

export async function publishCollection(userId:string,id:string){
 const path=collectionPath(userId,id);
 const col=await readPrivateJson<PrivateCollection>(path);
 if(!col||col.userId!==userId)throw new Error("COLLECTION_NOT_FOUND");
 if(!col.repositoryIds.length)throw new Error("PUBLIC_COLLECTION_REQUIRES_PROJECTS");
 const [profile,repos]=await Promise.all([readPrivateJson<UserProfile>(profilePath(userId)),listTrackedRepositories(userId)]);
 if(!profile)throw new Error("PROFILE_NOT_FOUND");
 const lookup=new Map(repos.map(r=>[r.repositoryId,r]));
 const published:Collection["projects"]=[];
 const newlyCreated:string[]=[];
 try{
  for(const repoId of col.repositoryIds){
   const r=lookup.get(repoId);
   if(!r||r.isPrivate)throw new Error("PUBLIC_COLLECTION_CONTAINS_PRIVATE_REPOSITORY");
   const publicId=String(r.repositoryId),p=publicProjectionPath("projects",publicId);
   const existing=await readPrivateJson<Project>(p);
   if(existing&&existing.ownerUserId!==userId)throw new Error("PROJECT_PUBLISHED_BY_ANOTHER_OWNER");
   const next=project(userId,profile.github.login,r,publicId,existing?.publishedAt);
   await upsertPrivateJson<Project>(p,()=>{newlyCreated.push(p);return next;},current=>current.ownerUserId===userId?{...next,publishedAt:current.publishedAt}:next);
   published.push({publicId,fullName:r.fullName,description:r.description,htmlUrl:r.htmlUrl,language:r.language,stars:r.stars,lastCheckedAt:r.lastSuccessfulAt});
  }
 }catch(error){
  for(const created of newlyCreated)await deletePrivateObject(created).catch(()=>undefined);
  throw error;
 }
 const publicId=col.publicId??randomUUID(),p=publicProjectionPath("collections",publicId),existing=await readPrivateJson<Collection>(p);
 if(existing&&existing.ownerUserId!==userId)throw new Error("PROJECT_PUBLISHED_BY_ANOTHER_OWNER");
 const now=new Date().toISOString();
 const value:Collection={type:"collection",publicId,ownerUserId:userId,ownerLogin:profile.github.login,title:col.name,description:col.description,projects:published,publishedAt:existing?.publishedAt??now,updatedAt:now};
 await upsertPrivateJson<Collection>(p,()=>value,current=>({...value,publishedAt:current.ownerUserId===userId?current.publishedAt:value.publishedAt}));
 await mutatePrivateJson<PrivateCollection>(path,current=>{if(current.userId!==userId)throw new Error("COLLECTION_NOT_FOUND");return {...current,publicId,updatedAt:now};});
 await pruneOrphanProjects(userId);
 const {ownerUserId,...safe}=value;return safe;
}

export async function unpublishCollection(userId:string,id:string){
 const path=collectionPath(userId,id);
 const col=await readPrivateJson<PrivateCollection>(path);
 if(!col||col.userId!==userId)return false;
 if(col.publicId){
  const p=publicProjectionPath("collections",col.publicId);
  const value=await readPrivateJson<Collection>(p);
  if(value?.ownerUserId===userId)await deletePrivateObject(p);
 }
 await mutatePrivateJson<PrivateCollection>(path,current=>({...current,publicId:null,updatedAt:new Date().toISOString()}));
 await pruneOrphanProjects(userId);
 return true;
}

export async function publishProfile(userId:string,raw:unknown){
 const input=profileSchema.parse(raw);
 const profile=await readPrivateJson<UserProfile>(profilePath(userId));
 if(!profile)throw new Error("PROFILE_NOT_FOUND");
 const pointerPath=publicProfilePointerPath(userId);
 const saved=await readPrivateJson<{publicId:string}>(pointerPath);
 const id=saved?.publicId??randomUUID(),path=publicProjectionPath("profiles",id),old=await readPrivateJson<Profile>(path),now=new Date().toISOString();
 const value:Profile={type:"profile",publicId:id,ownerUserId:userId,login:profile.github.login,displayName:input.displayName,bio:input.bio,avatarUrl:profile.github.avatarUrl,links:input.links,publishedAt:old?.ownerUserId===userId?old.publishedAt:now,updatedAt:now};
 await upsertPrivateJson<Profile>(path,()=>value,current=>current.ownerUserId===userId?{...value,publishedAt:current.publishedAt}:value);
 const next={publicId:id,updatedAt:now};
 await upsertPrivateJson(pointerPath,()=>next,()=>next);
 const {ownerUserId,...safe}=value;return safe;
}

export async function getPrivateProfilePublication(userId:string){
 const saved=await readPrivateJson<{publicId:string}>(publicProfilePointerPath(userId));
 if(!saved)return null;
 const value=await readPrivateJson<Profile>(publicProjectionPath("profiles",saved.publicId));
 if(!value||value.ownerUserId!==userId)return null;
 const {ownerUserId,...safe}=value;return safe;
}

export async function unpublishProfile(userId:string){
 const path=publicProfilePointerPath(userId);
 const saved=await readPrivateJson<{publicId:string}>(path);
 if(!saved)return false;
 const p=publicProjectionPath("profiles",saved.publicId),value=await readPrivateJson<Profile>(p);
 if(value?.ownerUserId===userId)await deletePrivateObject(p);
 await deletePrivateObject(path).catch(()=>undefined);
 return true;
}

export async function listPublicProjects(q=""){
 const rows=await readPublicRows<Project>("projects");
 const term=q.trim().toLowerCase();
 return rows
  .map(row=>row.value)
  .filter(v=>v.type==="project"&&typeof v.fullName==="string"&&(!term||v.fullName.toLowerCase().includes(term)||v.description?.toLowerCase().includes(term)))
  .map(({ownerUserId,...safe})=>safe)
  .sort((a,b)=>(b.stars??0)-(a.stars??0))
  .slice(0,100);
}

export async function getPublicProjection(kind:"profiles"|"collections"|"projects",id:string){
 let path:string;
 try{path=publicProjectionPath(kind,id);}catch{return null;}
 const value=await readPrivateJson<Profile|Collection|Project>(path);
 if(!value||value.type!==(kind==="profiles"?"profile":kind==="collections"?"collection":"project"))return null;
 const {ownerUserId,...safe}=value;
 return safe;
}
