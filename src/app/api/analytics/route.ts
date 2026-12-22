import {NextRequest} from "next/server";
import {requireSession} from "@/server/auth/session";
import {listActivityEvents} from "@/server/events/store";
import {listTrackedRepositories} from "@/server/repositories/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function GET(request:NextRequest){
 try{
  const {userId}=await requireSession();
  const requested=Number(request.nextUrl.searchParams.get("days")??30);
  const days=[7,30,90].includes(requested)?requested:30;
  const [events,repos]=await Promise.all([listActivityEvents(userId,10000),listTrackedRepositories(userId)]);
  const since=Date.now()-days*86400000;
  const rows=events.filter(e=>Date.parse(e.occurredAt)>=since);
  const byType:Record<string,number>={},byRepository:Record<string,number>={};
  for(const e of rows){byType[e.type]=(byType[e.type]??0)+1;byRepository[e.repositoryFullName]=(byRepository[e.repositoryFullName]??0)+1;}
  const dates=events.map(e=>Date.parse(e.observedAt)).filter(Number.isFinite);
  return Response.json({
   capturedAt:new Date().toISOString(),
   days,
   eventCount:rows.length,
   trackedRepositoryCount:repos.length,
   firstObservedAt:dates.length?new Date(Math.min(...dates)).toISOString():null,
   latestObservedAt:dates.length?new Date(Math.max(...dates)).toISOString():null,
   byType,
   byRepository:Object.entries(byRepository).sort((a,b)=>b[1]-a[1]).slice(0,10),
   coverage:"Solo se incluyen eventos observados por RepoRadar; no se reconstruye el historial anterior a la primera captura.",
  },{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return jsonError(e);}
}
