import type {Metadata,Viewport} from "next";
import type {ReactNode} from "react";
import "./globals.css";
const appUrl=process.env.NEXT_PUBLIC_APP_URL??"http://localhost:3000";
export const metadata:Metadata={metadataBase:new URL(appUrl),applicationName:"RepoRadar",title:{default:"RepoRadar — Observe what changes.",template:"%s · RepoRadar"},description:"Observa la actividad de tus repositorios de GitHub, comprende sus cambios y mantén el control desde un espacio privado.",robots:{index:false,follow:false}};
export const viewport:Viewport={themeColor:"#090c11",colorScheme:"dark"};
export default function RootLayout({children}:{children:ReactNode}){return <html lang="es"><body>{children}</body></html>;}
