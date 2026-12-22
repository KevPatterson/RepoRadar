"use client";
import {useEffect,useState} from "react";
import {ShieldAlert,ExternalLink} from "lucide-react";
type Alert={number:number;html_url?:string;security_advisory?:{summary:string;severity:string};dependency?:{package?:{name?:string};manifest_path?:string};secret_type_display_name?:string;rule?:{description?:string;severity?:string};state:string};
type Module={available:boolean;reason?:string;items?:Alert[]};
type Group={repositoryId:number;fullName:string;dependabot:Module;codeScanning:Module;secretScanning:Module};
function alertTitle(alert:Alert,moduleKey:string){
 if(moduleKey==="secretScanning")return alert.secret_type_display_name??("Secreto detectado #"+alert.number);
 if(moduleKey==="codeScanning")return alert.rule?.description??("Alerta de código #"+alert.number);
 return alert.security_advisory?.summary??alert.dependency?.package?.name??("Alerta #"+alert.number);
}
function alertMeta(alert:Alert,moduleKey:string){
 if(moduleKey==="secretScanning")return alert.state;
 if(moduleKey==="codeScanning")return (alert.rule?.severity??"")+" · "+alert.state;
 return (alert.security_advisory?.severity??alert.dependency?.manifest_path??alert.state);
}
export function SecurityView(){
 const [groups,setGroups]=useState<Group[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 useEffect(()=>{fetch("/api/monitoring?type=security",{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error("No se pudo consultar la cobertura.");return r.json() as Promise<{repositories:Group[]}>;}).then(d=>setGroups(d.repositories)).catch(e=>setError(e instanceof Error?e.message:"Error.")).finally(()=>setLoading(false));},[]);
 const types=[["dependabot","Dependabot"],["codeScanning","Code scanning"],["secretScanning","Secret scanning"]] as const;
 // Solo se suman alertas de módulos disponibles; un módulo no disponible no equivale a cero alertas.
 let count=0,unavailable=0;
 for(const group of groups)for(const [key] of types){const mod=group[key];if(mod.available)count+=(mod.items??[]).length;else unavailable++;}
 return <div><div className="flex items-center justify-between border-y border-[var(--rr-line)] py-5"><div><div className="rr-kicker">Alertas abiertas en módulos disponibles</div><div className="mt-2 text-3xl font-medium">{count}</div>{unavailable>0?<p className="mt-2 text-[10px] text-[var(--rr-warning)]">{unavailable} módulos no disponibles excluidos del recuento.</p>:null}</div><ShieldAlert size={22} className="text-[var(--rr-signal-blue)]"/></div>{loading?<p className="py-8 text-[12px] text-[var(--rr-text-secondary)]">Consultando módulos…</p>:null}{error?<p role="alert" className="py-4 text-[12px] text-[var(--rr-danger)]">{error}</p>:null}
 {groups.map(group=><section key={group.repositoryId} className="border-b border-[var(--rr-line)] py-5"><h3 className="text-[13px] font-semibold">{group.fullName}</h3><div className="mt-4 grid gap-4 md:grid-cols-3">{types.map(([key,label])=>{const mod=group[key];const items=mod.items??[];return <div key={key} className="border-t border-[var(--rr-line)] pt-3"><div className="flex justify-between text-[11px]"><span>{label}</span><span className="rr-mono">{mod.available?items.length:"—"}</span></div>{!mod.available?<p className="mt-2 text-[10px] leading-5 text-[var(--rr-warning)]">No disponible: {mod.reason}. No equivale a cero alertas.</p>:items.length===0?<p className="mt-2 text-[10px] text-[var(--rr-text-muted)]">Sin alertas abiertas devueltas.</p>:items.map(a=><div key={a.number} className="mt-3 border-t border-[var(--rr-line)] pt-3"><p className="text-[11px]">{alertTitle(a,key)}</p><p className="mt-1 text-[10px] text-[var(--rr-text-muted)]">{alertMeta(a,key)}</p>{a.html_url?<a className="rr-subtle-link mt-2" href={a.html_url} target="_blank" rel="noreferrer">Ver en GitHub <ExternalLink size={11}/></a>:null}</div>)}</div>;})}</div></section>)}
 <p className="mt-7 border-t border-[var(--rr-line)] pt-4 text-[11px] leading-5 text-[var(--rr-text-muted)]">RepoRadar muestra alertas que GitHub expone según permisos. No analiza el código por sí mismo ni certifica que un repositorio sea seguro.</p></div>;
}
