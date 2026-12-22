import {requireSession} from "@/server/auth/session";
import {listActivityEvents} from "@/server/events/store";
import {ActivityFeed} from "@/components/activity/activity-feed";
export const dynamic="force-dynamic";
export default async function ActivityPage(){const {userId}=await requireSession();const events=await listActivityEvents(userId,200);return <main className="rr-content"><header className="rr-page-header"><div><div className="rr-kicker">Espacio privado / 003</div><h1 className="rr-page-title">Actividad<span className="text-[var(--rr-signal-blue)]">.</span></h1><p className="rr-page-description">Cronología de los cambios que RepoRadar ha observado realmente.</p></div><span className="rr-mono text-[10px] text-[var(--rr-text-muted)]">{events.length} EVENTOS CAPTURADOS</span></header><ActivityFeed initialEvents={events}/></main>;}
