import {RepositoryManager} from "@/components/repositories/repository-manager";
export const dynamic="force-dynamic";
export default function RepositoriesPage(){return <main className="rr-content"><header className="rr-page-header"><div><div className="rr-kicker">Espacio privado / 002</div><h1 className="rr-page-title">Repositorios<span className="text-[var(--rr-signal-blue)]">.</span></h1><p className="rr-page-description">Elige qué repositorios autorizados forman parte de tu observatorio privado.</p></div></header><RepositoryManager/></main>;}
