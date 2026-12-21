import {MonitoringView} from "@/components/monitoring/monitoring-view";
export const dynamic="force-dynamic";
export default function MonitoringPage(){return <main className="rr-content"><header className="rr-page-header"><div><div className="rr-kicker">Observatorio / 004</div><h1 className="rr-page-title">Monitorización<span className="text-[var(--rr-signal-blue)]">.</span></h1><p className="rr-page-description">Pull requests, issues, workflows, checks y reglas consultadas a GitHub.</p></div></header><MonitoringView/></main>;}
