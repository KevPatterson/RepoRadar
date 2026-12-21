import {ModerationQueue} from "@/components/moderation/moderation-queue";
export const dynamic="force-dynamic";
export default function ModerationPage(){return <main className="rr-content"><header className="rr-page-header"><div><div className="rr-kicker">Operaciones / 009</div><h1 className="rr-page-title">Moderación<span className="text-[var(--rr-signal-blue)]">.</span></h1><p className="rr-page-description">Revisión de reportes del contenido público.</p></div></header><ModerationQueue/></main>;}
