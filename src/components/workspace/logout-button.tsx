"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {LogOut} from "lucide-react";
export function LogoutButton(){const [busy,setBusy]=useState(false),router=useRouter();async function logout(){setBusy(true);try{const r=await fetch("/api/auth/logout",{method:"POST"});if(!r.ok)throw new Error();router.replace("/");router.refresh();}finally{setBusy(false);}}return <button className="rr-nav-link w-full" onClick={()=>void logout()} disabled={busy}><LogOut size={16}/>{busy?"Cerrando sesión…":"Cerrar sesión"}</button>;}
