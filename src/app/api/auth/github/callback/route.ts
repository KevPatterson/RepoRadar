import {NextRequest,NextResponse} from "next/server";
import {env} from "@/lib/env";
import {consumeOAuthStateCookie,createSessionToken,setSessionCookie} from "@/server/auth/session";
import {completeGitHubOAuth} from "@/server/github/connections";
export const runtime="nodejs";
export async function GET(request:NextRequest){
 const error=request.nextUrl.searchParams.get("error");const code=request.nextUrl.searchParams.get("code");const state=request.nextUrl.searchParams.get("state");
 if(error||!code||!state||!(await consumeOAuthStateCookie(state)))return NextResponse.redirect(new URL("/?error=github_auth_failed",env.NEXT_PUBLIC_APP_URL));
 try{const profile=await completeGitHubOAuth(code);await setSessionCookie(createSessionToken(profile.userId,profile.sessionVersion));return NextResponse.redirect(new URL("/overview",env.NEXT_PUBLIC_APP_URL));}
 catch{return NextResponse.redirect(new URL("/?error=github_connection_failed",env.NEXT_PUBLIC_APP_URL));}
}
