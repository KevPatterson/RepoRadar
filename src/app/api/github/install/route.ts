import {NextResponse} from "next/server";
import {env} from "@/lib/env";
import {requireSession} from "@/server/auth/session";
export const runtime="nodejs";
export async function GET(){try{await requireSession();if(!env.GITHUB_APP_SLUG)return NextResponse.redirect(new URL("/settings?error=app_slug_missing",env.NEXT_PUBLIC_APP_URL));return NextResponse.redirect(new URL("https://github.com/apps/"+encodeURIComponent(env.GITHUB_APP_SLUG)+"/installations/new"));}catch{return NextResponse.redirect(new URL("/",env.NEXT_PUBLIC_APP_URL));}}
