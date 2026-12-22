import "server-only";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {DATA_SCHEMA_VERSION} from "@/lib/constants";
import {connectionPath,identityIndexPath,profilePath,userIndexPath} from "@/server/data/paths";
import {encryptSecret,type EncryptedSecret} from "@/server/security/crypto";
import {deletePrivateObject,mutatePrivateJson,readPrivateJson,upsertPrivateJson} from "@/server/storage/blob";

export type GitHubUser={id:number;login:string;name:string|null;avatar_url:string};

export type GitHubSnapshot={id:number;login:string;name:string|null;avatarUrl:string;htmlUrl:string};

export type GitHubConnection={
 schemaVersion:number;
 connectionId:string;
 userId:string;
 provider:"github";
 providerUserId:string;
 encryptedAccessToken:EncryptedSecret;
 encryptedRefreshToken:EncryptedSecret|null;
 accessTokenExpiresAt:string|null;
 refreshTokenExpiresAt:string|null;
 scope:string;
 createdAt:string;
 updatedAt:string;
};

export type UserProfile={
 schemaVersion:number;
 userId:string;
 github:GitHubSnapshot;
 primaryConnectionId:string;
 sessionVersion:number;
 createdAt:string;
 updatedAt:string;
};

type IdentityIndex={schemaVersion:number;userId:string;createdAt:string;updatedAt:string};
type UserIndexEntry={schemaVersion:number;userId:string;createdAt:string};

export type OAuthTokenGrant={
 accessToken:string;
 refreshToken?:string;
 expiresIn?:number;
 refreshExpiresIn?:number;
 scope?:string;
};

const githubUserSchema=z.object({
 id:z.number().int().positive(),
 login:z.string().min(1).max(100),
 name:z.string().max(200).nullable().optional(),
 avatar_url:z.string().url().max(500),
});

export function normalizeGitHubUser(raw:GitHubUser):GitHubSnapshot{
 const value=githubUserSchema.parse(raw);
 return {
  id:value.id,
  login:value.login,
  name:value.name??null,
  avatarUrl:value.avatar_url,
  htmlUrl:"https://github.com/"+encodeURIComponent(value.login),
 };
}

function expiryFromNow(seconds:number|undefined){
 return typeof seconds==="number"&&Number.isFinite(seconds)&&seconds>0
  ? new Date(Date.now()+seconds*1000).toISOString()
  : null;
}

async function ensureUserIndex(userId:string,now:string){
 await upsertPrivateJson<UserIndexEntry>(
  userIndexPath(userId),
  ()=>({schemaVersion:DATA_SCHEMA_VERSION,userId,createdAt:now}),
  current=>current,
 );
}

export async function getUserProfile(userId:string){
 const profile=await readPrivateJson<UserProfile>(profilePath(userId));
 if(!profile||profile.userId!==userId)return null;
 return profile;
}

export async function updateUserProfile(userId:string,updater:(profile:UserProfile)=>UserProfile){
 return mutatePrivateJson<UserProfile>(profilePath(userId),updater);
}

/**
 * Resuelve la identidad interna estable a partir de la identidad de GitHub.
 * El índice usa sha256(githubUserId) y nunca se expone al navegador.
 */
export async function provisionGitHubUser(rawUser:GitHubUser,grant:OAuthTokenGrant){
 const github=normalizeGitHubUser(rawUser);
 const now=new Date().toISOString();
 const index=await upsertPrivateJson<IdentityIndex>(
  identityIndexPath(github.id),
  ()=>({schemaVersion:DATA_SCHEMA_VERSION,userId:randomUUID(),createdAt:now,updatedAt:now}),
  current=>({...current,updatedAt:now}),
 );
 const userId=index.userId;
 const existingProfile=await getUserProfile(userId);
 const connectionId=existingProfile?.primaryConnectionId??randomUUID();

 const connection=await upsertPrivateJson<GitHubConnection>(
  connectionPath(userId,connectionId),
  ()=>({
   schemaVersion:DATA_SCHEMA_VERSION,
   connectionId,
   userId,
   provider:"github",
   providerUserId:String(github.id),
   encryptedAccessToken:encryptSecret(grant.accessToken),
   encryptedRefreshToken:grant.refreshToken?encryptSecret(grant.refreshToken):null,
   accessTokenExpiresAt:expiryFromNow(grant.expiresIn),
   refreshTokenExpiresAt:expiryFromNow(grant.refreshExpiresIn),
   scope:grant.scope??"",
   createdAt:now,
   updatedAt:now,
  }),
  current=>({
   ...current,
   providerUserId:String(github.id),
   encryptedAccessToken:encryptSecret(grant.accessToken),
   encryptedRefreshToken:grant.refreshToken?encryptSecret(grant.refreshToken):current.encryptedRefreshToken,
   accessTokenExpiresAt:expiryFromNow(grant.expiresIn)??current.accessTokenExpiresAt,
   refreshTokenExpiresAt:expiryFromNow(grant.refreshExpiresIn)??current.refreshTokenExpiresAt,
   scope:grant.scope??current.scope,
   updatedAt:now,
  }),
 );

 const profile=await upsertPrivateJson<UserProfile>(
  profilePath(userId),
  ()=>({
   schemaVersion:DATA_SCHEMA_VERSION,
   userId,
   github,
   primaryConnectionId:connection.connectionId,
   sessionVersion:1,
   createdAt:now,
   updatedAt:now,
  }),
  current=>({
   ...current,
   github,
   primaryConnectionId:connection.connectionId,
   updatedAt:now,
  }),
 );
 await ensureUserIndex(userId,now);
 return profile;
}

export async function removeStoredConnection(userId:string){
 const profile=await getUserProfile(userId);
 if(!profile)return {found:false,connectionId:null as string|null};
 const path=connectionPath(userId,profile.primaryConnectionId);
 const connection=await readPrivateJson<GitHubConnection>(path);
 if(connection)await deletePrivateObject(path);
 return {found:Boolean(connection),connectionId:profile.primaryConnectionId};
}
