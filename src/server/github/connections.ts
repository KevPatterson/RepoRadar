import "server-only";
import {connectionPath,profilePath} from "@/server/data/paths";
import {decryptSecret,encryptSecret} from "@/server/security/crypto";
import {readPrivateJson,readPrivateJsonWithEtag,updatePrivateJson} from "@/server/storage/blob";
import {exchangeOAuthCode,refreshOAuthToken,revokeOAuthToken} from "./oauth";
import {githubRequest} from "./http";
import {removeStoredConnection,provisionGitHubUser,type GitHubConnection,type GitHubUser,type UserProfile} from "@/server/users/store";

export async function completeGitHubOAuth(code:string){
 const tokens=await exchangeOAuthCode(code);
 const user=await githubRequest<GitHubUser>("/user",tokens.access_token);
 return provisionGitHubUser(user,{
  accessToken:tokens.access_token,
  refreshToken:tokens.refresh_token,
  expiresIn:tokens.expires_in,
  refreshExpiresIn:tokens.refresh_token_expires_in,
  scope:tokens.scope,
 });
}

function tokenIsFresh(connection:GitHubConnection,marginMs=120000){
 if(!connection.accessTokenExpiresAt)return true;
 return Date.parse(connection.accessTokenExpiresAt)>Date.now()+marginMs;
}

/**
 * Intenta revocar el token de GitHub del usuario y elimina la conexión almacenada.
 * Si la revocación remota falla, la conexión local se elimina igualmente para impedir su uso.
 */
export async function disconnectGitHubUser(userId:string){
 const profile=await readPrivateJson<UserProfile>(profilePath(userId));
 if(!profile)return {found:false,revoked:false};
 const path=connectionPath(userId,profile.primaryConnectionId);
 const connection=await readPrivateJson<GitHubConnection>(path);
 let revoked=false;
 if(connection){
  try{
   const accessToken=decryptSecret(connection.encryptedAccessToken);
   revoked=await revokeOAuthToken(accessToken);
  }catch{
   revoked=false;
  }
 }
 const removed=await removeStoredConnection(userId);
 return {found:removed.found,revoked};
}

export async function getUserAccessToken(userId:string):Promise<string>{
 const profile=await readPrivateJson<UserProfile>(profilePath(userId));
 if(!profile)throw new Error("USER_NOT_FOUND");
 const path=connectionPath(userId,profile.primaryConnectionId);
 const stored=await readPrivateJsonWithEtag<GitHubConnection>(path);
 if(!stored||stored.value.userId!==userId)throw new Error("GITHUB_NOT_CONNECTED");
 const connection=stored.value;
 if(tokenIsFresh(connection))return decryptSecret(connection.encryptedAccessToken);
 if(!connection.encryptedRefreshToken)throw new Error("GITHUB_REAUTH_REQUIRED");

 let token;
 try{
  token=await refreshOAuthToken(decryptSecret(connection.encryptedRefreshToken));
 }catch{
  // Otra instancia puede haber rotado ya el refresh token y guardado un token válido.
  const winner=await readPrivateJson<GitHubConnection>(path);
  if(winner&&winner.userId===userId&&tokenIsFresh(winner,60000))return decryptSecret(winner.encryptedAccessToken);
  throw new Error("GITHUB_REAUTH_REQUIRED");
 }

 const next:GitHubConnection={
  ...connection,
  encryptedAccessToken:encryptSecret(token.access_token),
  encryptedRefreshToken:token.refresh_token?encryptSecret(token.refresh_token):connection.encryptedRefreshToken,
  accessTokenExpiresAt:token.expires_in?new Date(Date.now()+token.expires_in*1000).toISOString():null,
  refreshTokenExpiresAt:token.refresh_token_expires_in?new Date(Date.now()+token.refresh_token_expires_in*1000).toISOString():connection.refreshTokenExpiresAt,
  scope:token.scope||connection.scope,
  updatedAt:new Date().toISOString(),
 };
 try{
  await updatePrivateJson(path,next,stored.etag);
  return token.access_token;
 }catch{
  const winner=await readPrivateJson<GitHubConnection>(path);
  if(winner&&winner.userId===userId&&tokenIsFresh(winner,60000))return decryptSecret(winner.encryptedAccessToken);
  throw new Error("GITHUB_TOKEN_REFRESH_CONFLICT");
 }
}
