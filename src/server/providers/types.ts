export type SourceProviderId="github"|"gitlab"|"bitbucket";
export type ProviderIdentity={provider:SourceProviderId;providerUserId:string;login:string;displayName:string|null;avatarUrl:string|null};
export type ProviderRepository={provider:SourceProviderId;providerRepositoryId:string;fullName:string;private:boolean;defaultBranch:string|null;webUrl:string};
export type ProviderCapabilities={commits:boolean;releases:boolean;mergeRequests:boolean;issues:boolean;pipelines:boolean;securityAlerts:boolean;webhooks:boolean;installations:boolean};
export interface SourceProvider{readonly id:SourceProviderId;readonly capabilities:ProviderCapabilities;getIdentity(accessToken:string):Promise<ProviderIdentity>;listRepositories(accessToken:string):Promise<ProviderRepository[]>;}
