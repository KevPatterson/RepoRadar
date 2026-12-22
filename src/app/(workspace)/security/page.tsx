import {SecurityView} from "@/components/monitoring/security-view";
export const dynamic="force-dynamic";
export default function SecurityPage(){return <main className="rr-content"><header className="rr-page-header"><div><div className="rr-kicker">Observatorio / 005</div><h1 className="rr-page-title">Seguridad<span className="text-[var(--rr-signal-blue)]">.</span></h1><p className="rr-page-description">Alertas que GitHub expone según los permisos de la instalación.</p></div></header><SecurityView/></main>;}
