import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {removeCollection,updateCollection} from "@/server/collections/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function PATCH(request:NextRequest,context:{params:Promise<{collectionId:string}>}){try{assertSameOrigin(request);const {userId}=await requireSession();const {collectionId}=await context.params;const patch=z.object({name:z.string().trim().min(1).max(80).optional(),description:z.string().max(400).optional(),repositoryIds:z.array(z.number().int().positive()).max(100).optional(),favorite:z.boolean().optional()}).strict().parse(await request.json());const collection=await updateCollection(userId,collectionId,patch);return collection?Response.json({collection},{headers:{"Cache-Control":"no-store"}}):Response.json({error:"not_found"},{status:404,headers:{"Cache-Control":"no-store"}});}catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400,headers:{"Cache-Control":"no-store"}}):jsonError(e);}}
export async function DELETE(request:NextRequest,context:{params:Promise<{collectionId:string}>}){try{assertSameOrigin(request);const {userId}=await requireSession();const {collectionId}=await context.params;const ok=await removeCollection(userId,collectionId);return Response.json({ok},{status:ok?200:404,headers:{"Cache-Control":"no-store"}});}catch(e){return jsonError(e);}}
