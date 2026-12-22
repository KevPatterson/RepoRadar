import "server-only";
import {env} from "@/lib/env";
import {getUserPreferences} from "@/server/users/preferences";
import {getTrackedRepository} from "@/server/repositories/store";
import {getInstallationToken} from "@/server/github/app";
import {githubRequest} from "@/server/github/http";
import {aiSummaryPath} from "@/server/data/paths";
import {upsertPrivateJson} from "@/server/storage/blob";
type Commit={sha:string;html_url:string;commit:{message:string;author:{date:string}|null}};
type Release={id:number;tag_name:string;name:string|null;html_url:string;body:string|null;published_at:string|null;draft:boolean};
const MAX_RESPONSE_BYTES=200000;
function redact(value:string){return value.replace(/(gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16})/g,"[REDACTED]").replace(/(password|secret|token|api[_-]?key)\s*[:=]\s*[^\s,;]+/gi,"$1=[REDACTED]").slice(0,1000);}
function validateEndpoint(raw:string){
 const endpoint=new URL(raw);
 if(endpoint.username||endpoint.password)throw new Error("AI_ENDPOINT_MUST_USE_HTTPS");
 const local=["localhost","127.0.0.1"].includes(endpoint.hostname);
 if(endpoint.protocol!=="https:"&&!(process.env.NODE_ENV!=="production"&&local))throw new Error("AI_ENDPOINT_MUST_USE_HTTPS");
 return endpoint;
}
export async function generateSummary(userId:string,repositoryId:number){
 const pref=await getUserPreferences(userId);if(!pref.aiSummariesEnabled)throw new Error("AI_CONSENT_REQUIRED");
 if(!env.AI_SUMMARIES_ENABLED||!env.AI_BASE_URL||!env.AI_API_KEY||!env.AI_MODEL)throw new Error("AI_PROVIDER_NOT_CONFIGURED");
 const endpoint=validateEndpoint(env.AI_BASE_URL);
 const repo=await getTrackedRepository(userId,repositoryId);if(!repo||!repo.tracking)throw new Error("REPOSITORY_NOT_FOUND");
 const token=await getInstallationToken(repo.installationId,"core"),root="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/");
 const [commits,releases]=await Promise.all([githubRequest<Commit[]>(root+"/commits?per_page=8",token),githubRequest<Release[]>(root+"/releases?per_page=3",token)]);
 const source=[...commits.slice(0,8).map(x=>({label:"Commit "+x.sha.slice(0,7),url:x.html_url})),...releases.filter(x=>!x.draft).map(x=>({label:"Release "+x.tag_name,url:x.html_url}))];
 const evidence={repository:repo.fullName,description:redact(repo.description??""),branch:repo.defaultBranch,commits:commits.slice(0,8).map(x=>({sha:x.sha.slice(0,7),message:redact(x.commit.message),date:x.commit.author?.date})),releases:releases.filter(x=>!x.draft).map(x=>({tag:x.tag_name,name:x.name,notes:redact(x.body??""),date:x.published_at}))};
 const url=endpoint.toString().replace(/\/$/,"")+"/chat/completions";
 const response=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+env.AI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:env.AI_MODEL,temperature:0.2,max_tokens:600,messages:[{role:"system",content:"Resume en español únicamente la evidencia proporcionada. No has leído el código fuente. No inventes defectos, vulnerabilidades ni motivaciones. Distingue hechos de interpretaciones y señala si la evidencia es limitada."},{role:"user",content:JSON.stringify(evidence)}]}),cache:"no-store",signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw new Error("AI_PROVIDER_REQUEST_FAILED");
 const declared=Number(response.headers.get("content-length")??"0");
 if(Number.isFinite(declared)&&declared>MAX_RESPONSE_BYTES)throw new Error("AI_PROVIDER_REQUEST_FAILED");
 const raw=await response.text();
 if(raw.length>MAX_RESPONSE_BYTES)throw new Error("AI_PROVIDER_REQUEST_FAILED");
 let result:{model?:string;choices?:Array<{message?:{content?:string}}>};
 try{result=JSON.parse(raw) as typeof result;}catch{throw new Error("AI_PROVIDER_EMPTY_RESPONSE");}
 const summary=result.choices?.[0]?.message?.content?.trim();if(!summary)throw new Error("AI_PROVIDER_EMPTY_RESPONSE");
 const value={schemaVersion:1,repositoryId,repository:repo.fullName,summary:summary.slice(0,4000),model:result.model??env.AI_MODEL,generatedAt:new Date().toISOString(),label:"GENERATED · AI",sources:source};
 const path=aiSummaryPath(userId,repositoryId);
 return upsertPrivateJson(path,()=>value,()=>value);
}
