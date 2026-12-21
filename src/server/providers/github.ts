import "server-only";
import type {SourceProvider,ProviderCapabilities,ProviderIdentity,ProviderRepository} from "./types";
import {githubRequest} from "@/server/github/http";
const capabilities:ProviderCapabilities={commits:true,releases:true,mergeRequests:true,issues:true,pipelines:true,securityAlerts:true,webhooks:true,installations:true};
export const githubProvider:SourceProvider={id:"github",capabilities,
 async getIdentity(accessToken:string):Promise<ProviderIdentity>{const value=await githubRequest<{id:number;login:string;name:string|null;avatar_url:string}>("/user",accessToken);return {provider:"github",providerUserId:String(value.id),login:value.login,displayName:value.name,avatarUrl:value.avatar_url};},
 async listRepositories(accessToken:string):Promise<ProviderRepository[]>{const values=await githubRequest<Array<{id:number;full_name:string;private:boolean;default_branch:string;html_url:string}>>("/user/repos?per_page=100&sort=updated",accessToken);return values.map(value=>({provider:"github",providerRepositoryId:String(value.id),fullName:value.full_name,private:value.private,defaultBranch:value.default_branch,webUrl:value.html_url}));}
};
