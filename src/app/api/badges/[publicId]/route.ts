import {buildBadgeSvg} from "@/lib/badges";
import {getPublicProjection} from "@/server/community/store";

export const runtime="nodejs";

/**
 * Insignia SVG generada desde la proyección pública del proyecto.
 * No usa datos privados ni caché persistente, de modo que la retirada es inmediata.
 */
export async function GET(_request:Request,context:{params:Promise<{publicId:string}>}){
 const {publicId}=await context.params;
 const project=await getPublicProjection("projects",publicId);
 if(!project||!("fullName" in project)){
  return Response.json({error:"not_found"},{status:404,headers:{"Cache-Control":"no-store"}});
 }
 const {svg}=buildBadgeSvg({fullName:project.fullName,stars:project.stars});
 return new Response(svg,{
  status:200,
  headers:{
   "Content-Type":"image/svg+xml; charset=utf-8",
   "Cache-Control":"no-store",
   "X-Content-Type-Options":"nosniff",
  },
 });
}
