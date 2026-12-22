import {NextRequest} from "next/server";
import {z} from "zod";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {integrationStatus,setDiscord,setTelegram,deleteIntegration} from "@/server/notifications/integrations";
import {jsonError} from "@/server/http/responses";
const input=z.discriminatedUnion("channel",[z.object({channel:z.literal("discord"),webhookUrl:z.string().url()}),z.object({channel:z.literal("telegram"),token:z.string().min(20),chatId:z.string().min(1)})]);
export const runtime="nodejs";
const NO_STORE={"Cache-Control":"private, no-store"};
export async function GET(){try{const {userId}=await requireSession();return Response.json({integrations:await integrationStatus(userId)},{headers:NO_STORE});}catch(e){return jsonError(e);}}
export async function PUT(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();const body=input.parse(await request.json());if(body.channel==="discord")await setDiscord(userId,body.webhookUrl);else await setTelegram(userId,body.token,body.chatId);return Response.json({integrations:await integrationStatus(userId)},{headers:NO_STORE});}catch(e){return e instanceof z.ZodError?Response.json({error:"invalid_request"},{status:400,headers:{"Cache-Control":"no-store"}}):jsonError(e);}}
export async function DELETE(request:NextRequest){try{assertSameOrigin(request);const {userId}=await requireSession();const channel=request.nextUrl.searchParams.get("channel");if(channel!=="discord"&&channel!=="telegram")return Response.json({error:"invalid_channel"},{status:400,headers:{"Cache-Control":"no-store"}});await deleteIntegration(userId,channel);return Response.json({integrations:await integrationStatus(userId)},{headers:NO_STORE});}catch(e){return jsonError(e);}}
