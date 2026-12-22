import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {getPrivateProfilePublication,profileSchema,publishProfile,unpublishProfile} from "@/server/community/store";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";
export async function GET(){try{const {userId}=await requireSession();return Response.json({profile:await getPrivateProfilePublication(userId)},{headers:{"Cache-Control":"private, no-store"}});}catch(e){return jsonError(e);}}
export async function PUT(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();return Response.json({profile:await publishProfile(userId,profileSchema.parse(await request.json()))},{headers:{"Cache-Control":"private, no-store"}});}catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400}):jsonError(e);}}
export async function DELETE(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();return Response.json({ok:await unpublishProfile(userId)},{headers:{"Cache-Control":"no-store"}});}catch(e){return jsonError(e);}}
