import {redirect} from "next/navigation";
import type {Metadata} from "next";
import {env} from "@/lib/env";
import {getSession} from "@/server/auth/session";
import {profilePath} from "@/server/data/paths";
import {readPrivateJson} from "@/server/storage/blob";
import type {UserProfile} from "@/server/users/store";
import {MobileShell} from "@/components/workspace/mobile-shell";
export const dynamic="force-dynamic";
export const metadata:Metadata={robots:{index:false,follow:false}};
export default async function WorkspaceLayout({children}:{children:React.ReactNode}){
 const session=await getSession();
 if(!session)redirect("/");
 const profile=await readPrivateJson<UserProfile>(profilePath(session.userId));
 if(!profile)redirect("/");
 const moderators=(env.MODERATOR_GITHUB_IDS??"").split(",").map(value=>value.trim()).filter(Boolean);
 const moderator=moderators.includes(String(profile.github.id));
 return <MobileShell login={profile.github.login} avatarUrl={profile.github.avatarUrl} moderator={moderator}>{children}</MobileShell>;
}
