import "server-only";
import {getTrackedRepository} from "@/server/repositories/store";
import {getInstallationToken} from "@/server/github/app";
import {githubRequest,GitHubApiError} from "@/server/github/http";
import {parseManifest,type Dependency} from "@/lib/dependencies/manifest";
type File={type:string;encoding:string;content:string;size:number;html_url:string};
const manifests=["package.json","requirements.txt","pyproject.toml","go.mod","Cargo.toml","pom.xml"];
export async function inspectDependencies(userId:string,id:number){
 const repo=await getTrackedRepository(userId,id);if(!repo||!repo.tracking)throw new Error("REPOSITORY_NOT_FOUND");
 const token=await getInstallationToken(repo.installationId,"core"),root="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/");
 const dependencies:Dependency[]=[],inspected:string[]=[],unavailable:string[]=[];
 for(const path of manifests){
  try{
   const f=await githubRequest<File>(root+"/contents/"+encodeURIComponent(path)+"?ref="+encodeURIComponent(repo.defaultBranch),token);
   if(f.type!=="file"||f.encoding!=="base64"||f.size>1000000)continue;
   const text=Buffer.from(f.content.replace(/\s/g,""),"base64").toString("utf8");
   const url="https://github.com/"+repo.fullName+"/blob/"+encodeURIComponent(repo.defaultBranch)+"/"+path;
   dependencies.push(...parseManifest(path,text,url));
   inspected.push(path);
  }catch(e){
   if(e instanceof GitHubApiError&&e.code==="not_found")continue;
   unavailable.push(path);
  }
 }
 const unique=new Map<string,Dependency>();
 for(const dep of dependencies)unique.set(dep.name+"@"+dep.version,dep);
 return {repository:repo.fullName,inspected,unavailable,dependencies:[...unique.values()].slice(0,500),capturedAt:new Date().toISOString(),disclaimer:"Inventario estático de manifiestos; no es un SBOM certificado ni un análisis de vulnerabilidades."};
}
