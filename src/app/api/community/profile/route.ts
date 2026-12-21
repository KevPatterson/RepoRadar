import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {getPrivateProfilePublication,publishProfile,unpublishProfile} from "@/server/community/store";
import {jsonError} from "@/server/http/responses";
const schema=z.object({displayName:z.string().trim().min(1).max(60),bio:z.string().max(280).optional(),links:z.array(z.object({label:z.string().min(1).max(24),url:z.string().url().max(300).refine(v=>v.startsWith("https://"))})).max(5).optional()});
export const runtime="nodejs";
export async function GET(){try{const {userId}=await requireSession();return Response.json({profile:await getPrivateProfilePublication(userId)});}catch(e){return jsonError(e);}}
export async function PUT(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();return Response.json({profile:await publishProfile(userId,schema.parse(await request.json()))});}catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400}):jsonError(e);}}
export async function DELETE(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();return Response.json({ok:await unpublishProfile(userId)});}catch(e){return jsonError(e);}}
