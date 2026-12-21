import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {generateSummary} from "@/server/ai/summary";
import {jsonError} from "@/server/http/responses";
export const runtime="nodejs";export const maxDuration=45;
export async function POST(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();const input=z.object({repositoryId:z.number().int().positive()}).parse(await request.json());return Response.json({summary:await generateSummary(userId,input.repositoryId)});}catch(e){if(e instanceof Error&&e.message==="AI_CONSENT_REQUIRED")return Response.json({error:"ai_consent_required"},{status:403});if(e instanceof Error&&e.message==="AI_PROVIDER_NOT_CONFIGURED")return Response.json({error:"ai_provider_not_configured"},{status:503});return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400}):jsonError(e);}}
