"use client";
import {useEffect,useState} from "react";
import {ExternalLink,EyeOff,Globe2,Plus,Save,Trash2} from "lucide-react";
type Link={label:string;url:string};
type Profile={publicId:string;displayName:string;bio:string;links:Link[]};
const MAX_LINKS=5;
export function ProfilePublisher(){
 const [profile,setProfile]=useState<Profile|null>(null),[name,setName]=useState(""),[bio,setBio]=useState(""),[links,setLinks]=useState<Link[]>([{label:"Portfolio",url:""}]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 useEffect(()=>{fetch("/api/community/profile",{cache:"no-store"}).then(async r=>r.ok?r.json():Promise.reject()).then(d=>{if(d.profile){setProfile(d.profile);setName(d.profile.displayName);setBio(d.profile.bio);if(d.profile.links?.length)setLinks(d.profile.links);}}).catch(()=>undefined);},[]);
 function updateLink(index:number,patch:Partial<Link>){setLinks(current=>current.map((item,i)=>i===index?{...item,...patch}:item));}
 function addLink(){setLinks(current=>current.length>=MAX_LINKS?current:[...current,{label:"",url:""}]);}
 function removeLink(index:number){setLinks(current=>current.length<=1?[{label:"Portfolio",url:""}]:current.filter((_,i)=>i!==index));}
 async function publish(){
  setBusy(true);setError("");
  try{
   const cleaned=links.map(item=>({label:item.label.trim(),url:item.url.trim()})).filter(item=>item.url||item.label&&item.label!=="Portfolio");
   if(cleaned.some(item=>!item.label||!item.url))throw new Error("Cada enlace necesita etiqueta y URL HTTPS.");
   const r=await fetch("/api/community/profile",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({displayName:name,bio,links:cleaned})});
   if(!r.ok)throw new Error("Comprueba el nombre y los enlaces HTTPS.");
   const d=await r.json();setProfile(d.profile);setLinks(d.profile.links?.length?d.profile.links:[{label:"Portfolio",url:""}]);setNotice("Perfil publicado.");
  }catch(e){setError(e instanceof Error?e.message:"Error.");}finally{setBusy(false);}
 }
 async function unpublish(){setBusy(true);try{const r=await fetch("/api/community/profile",{method:"DELETE"});if(!r.ok)throw new Error("No se pudo retirar.");setProfile(null);setNotice("Perfil retirado.");}catch(e){setError(e instanceof Error?e.message:"Error.");}finally{setBusy(false);}}
 return <section className="border-y border-[var(--rr-line)] py-6"><div className="rr-kicker">04 / Presencia pública opcional</div><div className="mt-2 flex items-center gap-2"><Globe2 size={15} className="text-[var(--rr-signal-blue)]"/><h2 className="text-[14px] font-medium">Perfil de comunidad</h2></div><p className="mt-2 max-w-xl text-[11px] leading-5 text-[var(--rr-text-secondary)]">Solo publicamos el nombre, biografía, avatar y enlaces que decides mostrar. No publicamos tu email, tokens ni la lista privada de repositorios.</p><div className="mt-4 grid max-w-xl gap-3"><label className="text-[11px]">Nombre público<input className="rr-field mt-2" value={name} onChange={e=>setName(e.target.value)} maxLength={60}/></label><label className="text-[11px]">Biografía<textarea className="rr-field mt-2" value={bio} onChange={e=>setBio(e.target.value)} maxLength={280} rows={3}/></label>
 {links.map((item,index)=><div key={index} className="grid gap-3 sm:grid-cols-[120px_1fr_auto]"><label className="text-[11px]">Etiqueta<input className="rr-field mt-2" value={item.label} onChange={e=>updateLink(index,{label:e.target.value})} maxLength={24}/></label><label className="text-[11px]">Enlace HTTPS<input className="rr-field mt-2" value={item.url} onChange={e=>updateLink(index,{url:e.target.value})} placeholder="https://…" maxLength={300}/></label><button type="button" className="rr-icon-button self-end" onClick={()=>removeLink(index)} aria-label="Quitar enlace"><Trash2 size={13}/></button></div>)}
 {links.length<MAX_LINKS?<button type="button" className="rr-button rr-button-compact w-fit" onClick={addLink}><Plus size={12}/> Añadir enlace ({links.length}/{MAX_LINKS})</button>:null}
 </div><div className="mt-4 flex flex-wrap gap-2"><button className="rr-button rr-button-primary" onClick={()=>void publish()} disabled={busy||!name.trim()}><Save size={12}/> Publicar / actualizar</button>{profile?<><button className="rr-button" onClick={()=>void unpublish()} disabled={busy}><EyeOff size={12}/> Retirar</button><a href={"/u/"+profile.publicId} target="_blank" className="rr-button"><ExternalLink size={12}/> Ver perfil</a></>:null}</div>{notice?<p role="status" className="mt-3 text-[11px] text-[var(--rr-success)]">{notice}</p>:null}{error?<p role="alert" className="mt-3 text-[11px] text-[var(--rr-danger)]">{error}</p>:null}</section>;
}
