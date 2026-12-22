import "server-only";
import {env} from "@/lib/env";
export type OAuthTokens={access_token:string;token_type:string;scope:string;expires_in?:number;refresh_token?:string;refresh_token_expires_in?:number};
async function post(body:URLSearchParams){if(!env.GITHUB_APP_CLIENT_ID||!env.GITHUB_APP_CLIENT_SECRET)throw new Error("GitHub OAuth is not configured");const response=await fetch("https://github.com/login/oauth/access_token",{method:"POST",headers:{Accept:"application/json","Content-Type":"application/x-www-form-urlencoded"},body,cache:"no-store",signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error("GitHub OAuth token exchange failed");const result=await response.json() as OAuthTokens&{error?:string};if(result.error||!result.access_token)throw new Error("GitHub OAuth token exchange was rejected");return result;}
export function exchangeOAuthCode(code:string){return post(new URLSearchParams({client_id:env.GITHUB_APP_CLIENT_ID??"",client_secret:env.GITHUB_APP_CLIENT_SECRET??"",redirect_uri:env.NEXT_PUBLIC_APP_URL+"/api/auth/github/callback",code}));}
export function refreshOAuthToken(refreshToken:string){return post(new URLSearchParams({client_id:env.GITHUB_APP_CLIENT_ID??"",client_secret:env.GITHUB_APP_CLIENT_SECRET??"",grant_type:"refresh_token",refresh_token:refreshToken}));}
/**
 * Revoca en GitHub el token de usuario de una GitHub App.
 * Devuelve true si GitHub aceptó la revocación; los fallos se tratan como best-effort.
 */
export async function revokeOAuthToken(accessToken:string){
 if(!env.GITHUB_APP_CLIENT_ID||!env.GITHUB_APP_CLIENT_SECRET)return false;
 const credentials=Buffer.from(env.GITHUB_APP_CLIENT_ID+":"+env.GITHUB_APP_CLIENT_SECRET).toString("base64");
 try{
  const response=await fetch("https://api.github.com/applications/"+encodeURIComponent(env.GITHUB_APP_CLIENT_ID)+"/token",{
   method:"DELETE",
   headers:{Accept:"application/vnd.github+json",Authorization:"Basic "+credentials,"Content-Type":"application/json","X-GitHub-Api-Version":"2022-11-28"},
   body:JSON.stringify({access_token:accessToken}),
   cache:"no-store",
   signal:AbortSignal.timeout(10000),
  });
  return response.ok||response.status===404||response.status===422;
 }catch{
  return false;
 }
}
