import {NextRequest} from "next/server";
import {assertSameOrigin,requireSession} from "@/server/auth/session";
import {disconnectGitHubUser} from "@/server/github/connections";
import {unlinkUserFromAllInstallations} from "@/server/github/install-index";
import {stopTrackingAll} from "@/server/repositories/store";
import {jsonError} from "@/server/http/responses";

export const runtime="nodejs";

/**
 * Desconecta GitHub: intenta revocar el token, detiene el seguimiento
 * y elimina la conexión cifrada, conservando el historial privado.
 */
export async function POST(request:NextRequest){
 try{
  assertSameOrigin(request);
  const {userId}=await requireSession();
  const result=await disconnectGitHubUser(userId);
  await stopTrackingAll(userId,"github_disconnected");
  await unlinkUserFromAllInstallations(userId).catch(()=>undefined);
  return Response.json({ok:true,revoked:result.revoked,connectionRemoved:result.found},{headers:{"Cache-Control":"no-store"}});
 }catch(e){return jsonError(e);}
}
