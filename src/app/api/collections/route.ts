import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {createCollection,listCollections} from "@/server/collections/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function GET(){try{const {userId}=await requireSession();return Response.json({collections:await listCollections(userId)},{headers:{"Cache-Control":"private, no-store"}});}catch(e){return jsonError(e);}}
export async function POST(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();const body=z.object({name:z.string().trim().min(1).max(80),description:z.string().max(400).optional(),repositoryIds:z.array(z.number().int().positive()).max(100).optional()}).parse(await request.json());return Response.json({collection:await createCollection(userId,body)},{status:201,headers:{"Cache-Control":"no-store"}});}catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400,headers:{"Cache-Control":"no-store"}}):jsonError(e);}}
