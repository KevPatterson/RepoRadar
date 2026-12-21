import {getPublicProjection} from "@/server/community/store";
export const runtime="nodejs";
export async function GET(_request:Request,context:{params:Promise<{publicId:string}>}){const {publicId}=await context.params;const data=await getPublicProjection("collections",publicId);if(!data)return Response.json({apiVersion:"v1",error:"not_found"},{status:404});return Response.json({apiVersion:"v1",data},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=300","Access-Control-Allow-Origin":"*"}});}
