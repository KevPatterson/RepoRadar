import "server-only";
import {createSign} from "node:crypto";
import {env} from "@/lib/env";
import {GitHubApiError,githubRequest} from "./http";

function b64(value:string|Buffer){
 return Buffer.from(value).toString("base64url");
}

export function createGitHubAppJwt(){
 if(!env.GITHUB_APP_ID||!env.GITHUB_APP_PRIVATE_KEY)throw new Error("GitHub App private key or ID missing");
 const now=Math.floor(Date.now()/1000);
 const part=b64(JSON.stringify({alg:"RS256",typ:"JWT"}))+"."+b64(JSON.stringify({iat:now-60,exp:now+8*60,iss:env.GITHUB_APP_ID}));
 const sign=createSign("RSA-SHA256");
 sign.update(part);
 sign.end();
 return part+"."+sign.sign(env.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g,"\n")).toString("base64url");
}

export type Scope=
 |"core"
 |"pulls"
 |"issues"
 |"workflows"
 |"checks"
 |"rules"
 |"dependabot"
 |"code_scanning"
 |"secret_scanning";

/**
 * Cada scope solicita únicamente los permisos de lectura necesarios para su módulo.
 * Un permiso no concedido a la GitHub App hace fallar solo ese scope, no el resto.
 */
const permissions:Record<Scope,Record<string,"read">>={
 core:{contents:"read",metadata:"read"},
 pulls:{metadata:"read",pull_requests:"read"},
 issues:{metadata:"read",issues:"read"},
 workflows:{metadata:"read",actions:"read"},
 checks:{metadata:"read",checks:"read"},
 rules:{metadata:"read",administration:"read"},
 dependabot:{metadata:"read",dependabot_alerts:"read"},
 code_scanning:{metadata:"read",code_scanning_alerts:"read"},
 secret_scanning:{metadata:"read",secret_scanning_alerts:"read"},
};

const cache=new Map<string,{token:string;expires:number}>();

export async function getInstallationToken(id:number,scope:Scope="core"){
 if(!Number.isSafeInteger(id)||id<=0)throw new GitHubApiError("not_found",404);
 const key=id+":"+scope;
 const old=cache.get(key);
 if(old&&old.expires>Date.now()+60000)return old.token;
 let response:{token:string;expires_at:string};
 try{
  response=await githubRequest<{token:string;expires_at:string}>("/app/installations/"+id+"/access_tokens",createGitHubAppJwt(),{
   method:"POST",
   body:JSON.stringify({permissions:permissions[scope]}),
  });
 }catch(error){
  if(error instanceof GitHubApiError&&error.status===422)throw new GitHubApiError("forbidden",403);
  throw error;
 }
 const expires=Date.parse(response.expires_at);
 if(!response.token||!Number.isFinite(expires))throw new Error("Invalid installation token");
 cache.set(key,{token:response.token,expires});
 return response.token;
}
