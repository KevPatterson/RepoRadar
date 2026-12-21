import {NextResponse} from "next/server";
import {env} from "@/lib/env";
import {createOAuthState,setOAuthStateCookie} from "@/server/auth/session";
export const runtime="nodejs";
export async function GET(){
 if(!env.GITHUB_APP_CLIENT_ID)return NextResponse.redirect(new URL("/?error=github_not_configured",env.NEXT_PUBLIC_APP_URL));
 const state=createOAuthState();await setOAuthStateCookie(state);
 const url=new URL("https://github.com/login/oauth/authorize");url.searchParams.set("client_id",env.GITHUB_APP_CLIENT_ID);url.searchParams.set("redirect_uri",env.NEXT_PUBLIC_APP_URL+"/api/auth/github/callback");url.searchParams.set("state",state);url.searchParams.set("allow_signup","false");
 return NextResponse.redirect(url);
}
