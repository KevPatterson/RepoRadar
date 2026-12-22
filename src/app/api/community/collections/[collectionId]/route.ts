import {NextRequest} from "next/server";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {publishCollection,unpublishCollection} from "@/server/community/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function POST(request:NextRequest,context:{params:Promise<{collectionId:string}>}){try{assertSameOrigin(request);const {userId}=await requireSession();return Response.json({publication:await publishCollection(userId,(await context.params).collectionId)},{headers:{"Cache-Control":"no-store"}});}catch(e){return jsonError(e);}}
export async function DELETE(request:NextRequest,context:{params:Promise<{collectionId:string}>}){try{assertSameOrigin(request);const {userId}=await requireSession();const ok=await unpublishCollection(userId,(await context.params).collectionId);return Response.json({ok},{status:ok?200:404,headers:{"Cache-Control":"no-store"}});}catch(e){return jsonError(e);}}
