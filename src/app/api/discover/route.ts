import {NextRequest} from "next/server";
import {listPublicProjects} from "@/server/community/store";
export const runtime="nodejs";
export async function GET(request:NextRequest){const q=(request.nextUrl.searchParams.get("q")??"").slice(0,100);const projects=await listPublicProjects(q);return Response.json({projects,generatedAt:new Date().toISOString()},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=300"}});}
