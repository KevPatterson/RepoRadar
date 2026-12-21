import {getPublicProjection} from "@/server/community/store";
export const runtime="nodejs";
export async function GET(_request:Request,context:{params:Promise<{publicId:string}>}){const {publicId}=await context.params;const project=await getPublicProjection("projects",publicId);if(!project)return Response.json({error:"not_found"},{status:404});return Response.json({project},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=300"}});}
