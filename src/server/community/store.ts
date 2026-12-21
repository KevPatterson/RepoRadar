import "server-only";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {collectionPath,profilePath,publicProjectionPath,publicProjectionPrefix} from "@/server/data/paths";
import {createPrivateJson,deletePrivateObject,inspectPrivateObject,listPrivateObjects,readPrivateJson,updatePrivateJson} from "@/server/storage/blob";
import {listTrackedRepositories,type TrackedRepository} from "@/server/repositories/store";
import type {PrivateCollection} from "@/server/collections/store";
import type {UserProfile} from "@/server/users/store";
export type Project={type:"project";publicId:string;ownerUserId:string;ownerLogin:string;repositoryId:number;fullName:string;description:string|null;htmlUrl:string;language:string|null;stars:number;forks:number;defaultBranch:string;lastCheckedAt:string|null;publishedAt:string;updatedAt:string};
export type Collection={type:"collection";publicId:string;ownerUserId:string;ownerLogin:string;title:string;description:string;projects:Array<{publicId:string;fullName:string;description:string|null;htmlUrl:string;language:string|null;stars:number;lastCheckedAt:string|null}>;publishedAt:string;updatedAt:string};
export type Profile={type:"profile";publicId:string;ownerUserId:string;login:string;displayName:string;bio:string;avatarUrl:string;links:Array<{label:string;url:string}>;publishedAt:string;updatedAt:string};
const profileSchema=z.object({displayName:z.string().trim().min(1).max(60),bio:z.string().trim().max(280).default(""),links:z.array(z.object({label:z.string().trim().min(1).max(24),url:z.string().url().max(300).refine(v=>v.startsWith("https://"))})).max(5).default([])});
function project(userId:string,login:string,repo:TrackedRepository,id:string):Project{if(repo.isPrivate)throw new Error("PRIVATE_REPOSITORY_CANNOT_BE_PUBLISHED");const now=new Date().toISOString();return {type:"project",publicId:id,ownerUserId:userId,ownerLogin:login,repositoryId:repo.repositoryId,fullName:repo.fullName,description:repo.description,htmlUrl:repo.htmlUrl,language:repo.language,stars:repo.stars,forks:repo.forks,defaultBranch:repo.defaultBranch,lastCheckedAt:repo.lastSuccessfulAt,publishedAt:now,updatedAt:now};}
export async function publishCollection(userId:string,id:string){
 const path=collectionPath(userId,id);const col=await readPrivateJson<PrivateCollection>(path);if(!col||col.userId!==userId)throw new Error("COLLECTION_NOT_FOUND");if(!col.repositoryIds.length)throw new Error("PUBLIC_COLLECTION_REQUIRES_PROJECTS");
 const [profile,repos]=await Promise.all([readPrivateJson<UserProfile>(profilePath(userId)),listTrackedRepositories(userId)]);if(!profile)throw new Error("PROFILE_NOT_FOUND");
 const lookup=new Map(repos.map(r=>[r.repositoryId,r]));const published=[];
 for(const repoId of col.repositoryIds){const r=lookup.get(repoId);if(!r||r.isPrivate)throw new Error("PUBLIC_COLLECTION_CONTAINS_PRIVATE_REPOSITORY");const publicId=String(r.repositoryId),p=publicProjectionPath("projects",publicId),existing=await readPrivateJson<Project>(p);if(existing&&existing.ownerUserId!==userId)throw new Error("PROJECT_PUBLISHED_BY_ANOTHER_OWNER");const next=project(userId,profile.github.login,r,publicId);if(existing){const meta=await inspectPrivateObject(p);await updatePrivateJson(p,{...next,publishedAt:existing.publishedAt},meta.etag);}else await createPrivateJson(p,next);published.push({publicId,fullName:r.fullName,description:r.description,htmlUrl:r.htmlUrl,language:r.language,stars:r.stars,lastCheckedAt:r.lastSuccessfulAt});}
 const publicId=col.publicId??randomUUID(),p=publicProjectionPath("collections",publicId),existing=await readPrivateJson<Collection>(p),now=new Date().toISOString();
 const value:Collection={type:"collection",publicId,ownerUserId:userId,ownerLogin:profile.github.login,title:col.name,description:col.description,projects:published,publishedAt:existing?.publishedAt??now,updatedAt:now};
 if(existing){const meta=await inspectPrivateObject(p);await updatePrivateJson(p,value,meta.etag);}else await createPrivateJson(p,value);
 const meta=await inspectPrivateObject(path);await updatePrivateJson(path,{...col,publicId,updatedAt:now},meta.etag);const {ownerUserId,...safe}=value;return safe;
}
export async function unpublishCollection(userId:string,id:string){
 const path=collectionPath(userId,id);const col=await readPrivateJson<PrivateCollection>(path);if(!col||col.userId!==userId)return false;
 if(col.publicId){const p=publicProjectionPath("collections",col.publicId),v=await readPrivateJson<Collection>(p);if(v?.ownerUserId===userId)await deletePrivateObject(p);}
 const publicCols=await listPrivateObjects(publicProjectionPrefix("collections"),5000);const rows=await Promise.all(publicCols.blobs.map(b=>readPrivateJson<Collection>(b.pathname)));
 const retained=new Set(rows.filter((v):v is Collection=>Boolean(v&&v.ownerUserId===userId&&v.publicId!==col.publicId)).flatMap(v=>v.projects.map(p=>p.publicId)));
 for(const id of col.repositoryIds){if(retained.has(String(id)))continue;const p=publicProjectionPath("projects",String(id)),v=await readPrivateJson<Project>(p);if(v?.ownerUserId===userId)await deletePrivateObject(p);}
 const meta=await inspectPrivateObject(path);await updatePrivateJson(path,{...col,publicId:null,updatedAt:new Date().toISOString()},meta.etag);return true;
}
export async function publishProfile(userId:string,raw:unknown){
 const input=profileSchema.parse(raw);const profile=await readPrivateJson<UserProfile>(profilePath(userId));if(!profile)throw new Error("PROFILE_NOT_FOUND");
 const privatePath="rr/v1/users/"+userId+"/public-profile.json";const saved=await readPrivateJson<{publicId:string}>(privatePath);const id=saved?.publicId??randomUUID(),path=publicProjectionPath("profiles",id),old=await readPrivateJson<Profile>(path),now=new Date().toISOString();
 const value:Profile={type:"profile",publicId:id,ownerUserId:userId,login:profile.github.login,displayName:input.displayName,bio:input.bio,avatarUrl:profile.github.avatarUrl,links:input.links,publishedAt:old?.publishedAt??now,updatedAt:now};
 if(old){const meta=await inspectPrivateObject(path);await updatePrivateJson(path,value,meta.etag);}else await createPrivateJson(path,value);
 const next={publicId:id,updatedAt:now};if(saved){const meta=await inspectPrivateObject(privatePath);await updatePrivateJson(privatePath,next,meta.etag);}else await createPrivateJson(privatePath,next);
 const {ownerUserId,...safe}=value;return safe;
}
export async function getPrivateProfilePublication(userId:string){const saved=await readPrivateJson<{publicId:string}>("rr/v1/users/"+userId+"/public-profile.json");if(!saved)return null;const value=await readPrivateJson<Profile>(publicProjectionPath("profiles",saved.publicId));if(!value||value.ownerUserId!==userId)return null;const {ownerUserId,...safe}=value;return safe;}
export async function unpublishProfile(userId:string){const path="rr/v1/users/"+userId+"/public-profile.json";const saved=await readPrivateJson<{publicId:string}>(path);if(!saved)return false;const p=publicProjectionPath("profiles",saved.publicId),value=await readPrivateJson<Profile>(p);if(value?.ownerUserId===userId)await deletePrivateObject(p);await deletePrivateObject(path);return true;}
export async function listPublicProjects(q=""){const page=await listPrivateObjects(publicProjectionPrefix("projects"),5000);const rows=await Promise.all(page.blobs.map(b=>readPrivateJson<Project>(b.pathname)));const term=q.trim().toLowerCase();return rows.filter((v):v is Project=>Boolean(v&&(!term||v.fullName.toLowerCase().includes(term)||v.description?.toLowerCase().includes(term)))).map(({ownerUserId,...safe})=>safe).sort((a,b)=>b.stars-a.stars).slice(0,100);}
export async function getPublicProjection(kind:"profiles"|"collections"|"projects",id:string){const value=await readPrivateJson<Profile|Collection|Project>(publicProjectionPath(kind,id));if(!value||value.type!==(kind==="profiles"?"profile":kind==="collections"?"collection":"project"))return null;const {ownerUserId,...safe}=value;return safe;}
