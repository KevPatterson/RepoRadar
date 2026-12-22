import {NextRequest} from "next/server";
import {requireSession} from "@/server/auth/session";
import {getMonitoring} from "@/server/monitoring/service";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";export const maxDuration=60;
export async function GET(request:NextRequest){try{const {userId}=await requireSession();return Response.json(await getMonitoring(userId,request.nextUrl.searchParams.get("type")),{headers:{"Cache-Control":"private, no-store"}});}catch(e){return jsonError(e);}}
