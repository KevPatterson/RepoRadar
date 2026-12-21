import "server-only";
import {createSign} from "node:crypto";
import {env} from "@/lib/env";
import {githubRequest} from "./http";
function b64(value:string|Buffer){return Buffer.from(value).toString("base64url");}
export function createGitHubAppJwt(){if(!env.GITHUB_APP_ID||!env.GITHUB_APP_PRIVATE_KEY)throw new Error("GitHub App private key or ID missing");const now=Math.floor(Date.now()/1000);const part=b64(JSON.stringify({alg:"RS256",typ:"JWT"}))+"."+b64(JSON.stringify({iat:now-60,exp:now+8*60,iss:env.GITHUB_APP_ID}));const sign=createSign("RSA-SHA256");sign.update(part);sign.end();return part+"."+sign.sign(env.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g,"\n")).toString("base64url");}
export type Scope="core"|"monitoring"|"checks"|"rules"|"dependabot"|"code_scanning"|"secret_scanning";
const permissions:Record<Scope,Record<string,"read">>={core:{contents:"read",metadata:"read"},monitoring:{contents:"read",metadata:"read",pull_requests:"read",issues:"read",actions:"read"},checks:{metadata:"read",checks:"read"},rules:{metadata:"read",administration:"read"},dependabot:{metadata:"read",dependabot_alerts:"read"},code_scanning:{metadata:"read",code_scanning_alerts:"read"},secret_scanning:{metadata:"read",secret_scanning_alerts:"read"}};
const cache=new Map<string,{token:string;expires:number}>();
export async function getInstallationToken(id:number,scope:Scope="core"){const key=id+":"+scope;const old=cache.get(key);if(old&&old.expires>Date.now()+60000)return old.token;const response=await githubRequest<{token:string;expires_at:string}>("/app/installations/"+id+"/access_tokens",createGitHubAppJwt(),{method:"POST",body:JSON.stringify({permissions:permissions[scope]})});const expires=Date.parse(response.expires_at);if(!response.token||!Number.isFinite(expires))throw new Error("Invalid installation token");cache.set(key,{token:response.token,expires});return response.token;}
