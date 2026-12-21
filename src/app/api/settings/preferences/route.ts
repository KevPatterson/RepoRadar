import {NextRequest} from "next/server";
import {z} from "zod";
import {env} from "@/lib/env";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {getUserPreferences,updateUserPreferences} from "@/server/users/preferences";
import {jsonError} from "@/server/http/responses";
const schema=z.object({timezone:z.string().max(64).optional(),notifications:z.object({inApp:z.boolean().optional(),discord:z.boolean().optional(),telegram:z.boolean().optional()}).optional(),aiSummariesEnabled:z.boolean().optional()}).strict();
export const runtime="nodejs";
export async function GET(){try{const {userId}=await requireSession();return Response.json({preferences:await getUserPreferences(userId),aiAvailable:env.AI_SUMMARIES_ENABLED==="true"&&Boolean(env.AI_BASE_URL&&env.AI_API_KEY&&env.AI_MODEL)});}catch(e){return jsonError(e);}}
export async function PUT(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();return Response.json({preferences:await updateUserPreferences(userId,schema.parse(await request.json()))});}catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400}):jsonError(e);}}
