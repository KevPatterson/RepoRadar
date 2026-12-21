import "server-only";
import {getTrackedRepository} from "@/server/repositories/store";
import {getInstallationToken} from "@/server/github/app";
import {githubRequest} from "@/server/github/http";
type File={type:string;encoding:string;content:string;size:number;html_url:string};
export type Dependency={name:string;version:string;kind:"runtime"|"development";manifest:string;sourceUrl:string};
const manifests=["package.json","requirements.txt","pyproject.toml","go.mod","Cargo.toml","pom.xml"];
function parse(path:string,text:string,url:string):Dependency[]{
 const rows:Dependency[]=[];
 if(path==="package.json"){const value=JSON.parse(text) as Record<string,unknown>;for(const [group,kind] of [["dependencies","runtime"],["devDependencies","development"],["optionalDependencies","runtime"]] as const){const v=value[group];if(v&&typeof v==="object"&&!Array.isArray(v))for(const [name,version] of Object.entries(v))if(typeof version==="string")rows.push({name,version,kind,manifest:path,sourceUrl:url});}}
 else if(path==="requirements.txt"||path==="pyproject.toml"){for(const line of text.split(/\r?\n/)){const m=/^\s*([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*(==|~=|>=|<=|>|<)?\s*([A-Za-z0-9.+!*_-]+)?/.exec(line);if(m&&m[1]&&!line.trim().startsWith("#"))rows.push({name:m[1],version:(m[2]??"")+(m[3]??"unspecified"),kind:"runtime",manifest:path,sourceUrl:url});}}
 else if(path==="go.mod"){for(const m of text.matchAll(/^\s*([\w./-]+)\s+(v[^\s]+)$/gm))rows.push({name:m[1],version:m[2],kind:"runtime",manifest:path,sourceUrl:url});}
 else if(path==="Cargo.toml"){let active=false;for(const line of text.split(/\r?\n/)){if(/^\s*\[/.test(line))active=/^\s*\[(dev-|build-)?dependencies\]/.test(line);else if(active){const m=/^\s*([\w-]+)\s*=\s*\"([^\"]+)\"/.exec(line);if(m)rows.push({name:m[1],version:m[2],kind:"runtime",manifest:path,sourceUrl:url});}}}
 else if(path==="pom.xml"){for(const m of text.matchAll(/<dependency>\s*<groupId>([^<]+)<\/groupId>\s*<artifactId>([^<]+)<\/artifactId>\s*(?:<version>([^<]+)<\/version>)?/g))rows.push({name:m[1]+":"+m[2],version:m[3]??"managed",kind:"runtime",manifest:path,sourceUrl:url});}
 return rows;
}
export async function inspectDependencies(userId:string,id:number){
 const repo=await getTrackedRepository(userId,id);if(!repo||!repo.tracking)throw new Error("REPOSITORY_NOT_FOUND");const token=await getInstallationToken(repo.installationId,"core"),root="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/");
 const dependencies:Dependency[]=[],inspected:string[]=[],unavailable:string[]=[];
 for(const path of manifests){try{const f=await githubRequest<File>(root+"/contents/"+encodeURIComponent(path)+"?ref="+encodeURIComponent(repo.defaultBranch),token);if(f.type!=="file"||f.encoding!=="base64"||f.size>1000000)continue;const text=Buffer.from(f.content.replace(/\s/g,""),"base64").toString("utf8");const url="https://github.com/"+repo.fullName+"/blob/"+encodeURIComponent(repo.defaultBranch)+"/"+path;dependencies.push(...parse(path,text,url));inspected.push(path);}catch(e){if(e instanceof Error&&e.message.includes("not_found"))continue;unavailable.push(path);}}
 const unique=new Map<string,Dependency>();for(const dep of dependencies)unique.set(dep.name+"@"+dep.version,dep);
 return {repository:repo.fullName,inspected,unavailable,dependencies:[...unique.values()].slice(0,500),capturedAt:new Date().toISOString(),disclaimer:"Inventario estático de manifiestos; no es un SBOM certificado ni un análisis de vulnerabilidades."};
}
