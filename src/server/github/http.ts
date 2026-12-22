import "server-only";
export class GitHubApiError extends Error{constructor(public code:"unauthorized"|"forbidden"|"not_found"|"rate_limited"|"upstream_error",public status:number){super(code);}}
export async function githubRequest<T>(path:string,token:string,init:RequestInit={}):Promise<T>{
 const response=await fetch("https://api.github.com"+path,{...init,headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json",...init.headers},cache:"no-store",signal:init.signal??AbortSignal.timeout(20000)});
 if(!response.ok){const remaining=response.headers.get("x-ratelimit-remaining");const retry=response.headers.get("retry-after");const code=response.status===401?"unauthorized":response.status===403?(remaining==="0"||retry?"rate_limited":"forbidden"):response.status===404?"not_found":"upstream_error";throw new GitHubApiError(code,response.status);}
 return response.status===204?undefined as T:await response.json() as T;
}
