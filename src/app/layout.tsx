import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:{default:"RepoRadar — Observe what changes.",template:"%s · RepoRadar"},description:"GitHub Project Intelligence. Monitor the repositories that matter, understand what changes, and keep your work in view.",applicationName:"RepoRadar"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body>{children}</body></html>}
