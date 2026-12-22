import "server-only";
import {getInstallationToken} from "@/server/github/app";
import {githubRequest,GitHubApiError} from "@/server/github/http";
import {appendActivityEvent} from "@/server/events/store";
import {getTrackedRepository,listTrackedRepositories,updateTrackedRepository,type TrackedRepository} from "@/server/repositories/store";
type Commit={sha:string;html_url:string;commit:{message:string;author:{date:string;name:string}|null}};
type Release={id:number;tag_name:string;name:string|null;html_url:string;published_at:string|null;draft:boolean};
type Tag={name:string;commit:{sha:string}};
type RepoMeta={stargazers_count:number;forks_count:number;open_issues_count:number;default_branch:string;description:string|null;language:string|null;archived:boolean;disabled:boolean;pushed_at:string|null};
function isMuted(repo:TrackedRepository,type:TrackedRepository["mutedEventTypes"][number]){return Boolean(repo.mutedEventTypes?.includes(type));}
export async function syncRepository(userId:string,repositoryId:number){
 const repo=await getTrackedRepository(userId,repositoryId);if(!repo)throw new Error("REPOSITORY_NOT_FOUND");if(!repo.tracking||repo.disabled)throw new Error("REPOSITORY_NOT_TRACKED");
 const token=await getInstallationToken(repo.installationId,"core");const root="/repos/"+repo.fullName.split("/").map(encodeURIComponent).join("/");const now=new Date().toISOString();const initial=!repo.lastSuccessfulAt;
 try{
  const [meta,commits,releases,tags]=await Promise.all([
   githubRequest<RepoMeta>(root,token),
   githubRequest<Commit[]>(root+"/commits?per_page=1",token),githubRequest<Release[]>(root+"/releases?per_page=10",token),githubRequest<Tag[]>(root+"/tags?per_page=1",token)
  ]);
  const commit=commits[0]??null;const release=releases.find(x=>!x.draft)??null;const tag=tags[0]??null;
  if(!initial&&commit&&commit.sha!==repo.lastCommitSha&&!isMuted(repo,"commit"))await appendActivityEvent({userId,repositoryId,repositoryFullName:repo.fullName,type:"commit",title:commit.commit.message.split("\n")[0].slice(0,160),summary:"Nuevo commit "+commit.sha.slice(0,7),url:commit.html_url,occurredAt:commit.commit.author?.date??now,observedAt:now,source:"polling",sourceId:commit.sha});
  if(!initial&&release&&release.id!==repo.lastReleaseId&&!isMuted(repo,"release"))await appendActivityEvent({userId,repositoryId,repositoryFullName:repo.fullName,type:"release",title:release.name||release.tag_name,summary:"Release publicada: "+release.tag_name,url:release.html_url,occurredAt:release.published_at??now,observedAt:now,source:"polling",sourceId:String(release.id)});
  if(!initial&&tag&&tag.name!==repo.lastTagName&&!isMuted(repo,"tag"))await appendActivityEvent({userId,repositoryId,repositoryFullName:repo.fullName,type:"tag",title:tag.name,summary:"Tag detectado; no se ha clasificado como release.",url:"https://github.com/"+repo.fullName+"/tree/"+encodeURIComponent(tag.name),occurredAt:now,observedAt:now,source:"polling",sourceId:tag.commit.sha});
  const updated=await updateTrackedRepository(userId,repositoryId,(current:TrackedRepository)=>({...current,stars:meta.stargazers_count,forks:meta.forks_count,openIssues:meta.open_issues_count,defaultBranch:meta.default_branch,description:meta.description,language:meta.language,archived:meta.archived,disabled:meta.disabled,githubPushedAt:meta.pushed_at,lastCommitSha:commit?.sha??current.lastCommitSha,lastReleaseId:release?.id??current.lastReleaseId,lastTagName:tag?.name??current.lastTagName,lastCheckedAt:now,lastSuccessfulAt:now,nextEligibleAt:new Date(Date.now()+900000).toISOString(),lastError:null,updatedAt:now}));
  return {repository:updated,initialSync:initial,checkedAt:now};
 }catch(error){const api=error instanceof GitHubApiError?error:null;await updateTrackedRepository(userId,repositoryId,current=>({...current,lastCheckedAt:now,nextEligibleAt:new Date(Date.now()+(api?.code==="rate_limited"?900000:300000)).toISOString(),lastError:api?.code??"upstream_error",updatedAt:now})).catch(()=>undefined);throw error;}
}
export async function reconcileUserRepositories(userId:string,limit=20){const repos=(await listTrackedRepositories(userId)).filter(r=>r.tracking&&!r.disabled&&(!r.nextEligibleAt||Date.parse(r.nextEligibleAt)<=Date.now())).sort((a,b)=>(a.lastSuccessfulAt??"").localeCompare(b.lastSuccessfulAt??"")).slice(0,Math.min(20,Math.max(1,limit)));const results=[];for(const repo of repos){try{await syncRepository(userId,repo.repositoryId);results.push({repositoryId:repo.repositoryId,status:"success"});}catch(e){results.push({repositoryId:repo.repositoryId,status:e instanceof GitHubApiError?e.code:"error"});}}return results;}
