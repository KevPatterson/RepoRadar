import {NextRequest} from "next/server";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {listTrackedRepositories} from "@/server/repositories/store";
import {syncRepository} from "@/server/sync/service";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function POST(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();const body=await request.json().catch(()=>({})) as {repositoryId?:number};const all=await listTrackedRepositories(userId);const targets=body.repositoryId?[all.find(r=>r.repositoryId===body.repositoryId)].filter(Boolean):all.filter(r=>r.tracking).slice(0,10);const results=[];for(const repo of targets){if(!repo)continue;try{await syncRepository(userId,repo.repositoryId);results.push({repositoryId:repo.repositoryId,status:"success"});}catch(e){results.push({repositoryId:repo.repositoryId,status:e instanceof Error?e.message:"error"});}}return Response.json({results});}catch(e){return jsonError(e);}}
