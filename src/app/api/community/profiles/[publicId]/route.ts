import {getPublicProjection} from "@/server/community/store";
export const runtime="nodejs";
export async function GET(_request:Request,context:{params:Promise<{publicId:string}>}){const {publicId}=await context.params;const profile=await getPublicProjection("profiles",publicId);if(!profile)return Response.json({error:"not_found"},{status:404});return Response.json({profile},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=300"}});}
