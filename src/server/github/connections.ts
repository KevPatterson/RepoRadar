import "server-only";
import {connectionPath,profilePath} from "@/server/data/paths";
import {decryptSecret,encryptSecret} from "@/server/security/crypto";
import {inspectPrivateObject,readPrivateJson,updatePrivateJson} from "@/server/storage/blob";
import {exchangeOAuthCode,refreshOAuthToken} from "./oauth";
import {githubRequest} from "./http";
import {provisionGitHubUser,type GitHubConnection,type GitHubUser,type UserProfile} from "@/server/users/store";
export async function completeGitHubOAuth(code:string){const tokens=await exchangeOAuthCode(code);const user=await githubRequest<GitHubUser>("/user",tokens.access_token);return provisionGitHubUser(user,{accessToken:tokens.access_token,refreshToken:tokens.refresh_token,expiresIn:tokens.expires_in,refreshExpiresIn:tokens.refresh_token_expires_in});}
export async function getUserAccessToken(userId:string){
 const profile=await readPrivateJson<UserProfile>(profilePath(userId));if(!profile)throw new Error("USER_NOT_FOUND");const path=connectionPath(userId,profile.primaryConnectionId),connection=await readPrivateJson<GitHubConnection>(path);if(!connection||connection.userId!==userId)throw new Error("GITHUB_NOT_CONNECTED");
 if(!connection.accessTokenExpiresAt||Date.parse(connection.accessTokenExpiresAt)>Date.now()+120000)return decryptSecret(connection.encryptedAccessToken);
 if(!connection.encryptedRefreshToken)throw new Error("GITHUB_REAUTH_REQUIRED");
 const token=await refreshOAuthToken(decryptSecret(connection.encryptedRefreshToken));const next={...connection,encryptedAccessToken:encryptSecret(token.access_token),encryptedRefreshToken:token.refresh_token?encryptSecret(token.refresh_token):connection.encryptedRefreshToken,accessTokenExpiresAt:token.expires_in?new Date(Date.now()+token.expires_in*1000).toISOString():null,refreshTokenExpiresAt:token.refresh_token_expires_in?new Date(Date.now()+token.refresh_token_expires_in*1000).toISOString():connection.refreshTokenExpiresAt,updatedAt:new Date().toISOString()};
 const meta=await inspectPrivateObject(path);try{await updatePrivateJson(path,next,meta.etag);return token.access_token;}catch{const winner=await readPrivateJson<GitHubConnection>(path);if(winner?.accessTokenExpiresAt&&Date.parse(winner.accessTokenExpiresAt)>Date.now()+60000)return decryptSecret(winner.encryptedAccessToken);throw new Error("GITHUB_TOKEN_REFRESH_CONFLICT");}
}
