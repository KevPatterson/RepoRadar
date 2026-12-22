/**
 * Construye la insignia SVG de un proyecto publicado.
 * Es una función pura para poder probar el escapado sin depender de Next.
 */
export function escapeXml(value:string){
 return value
  .replace(/&/g,"&amp;")
  .replace(/</g,"&lt;")
  .replace(/>/g,"&gt;")
  .replace(/"/g,"&quot;")
  .replace(/'/g,"&apos;");
}

export function buildBadgeSvg(project:{fullName:string;stars?:number}){
 const label="reporadar";
 const name=project.fullName.length>32?project.fullName.slice(0,29)+"…":project.fullName;
 const stars=Number.isFinite(project.stars)?Math.max(0,Math.trunc(project.stars as number)):0;
 const value=name+" · ★ "+stars.toLocaleString("en-US");
 const leftWidth=64,rightWidth=Math.max(96,Math.round(value.length*6.4)+20),width=leftWidth+rightWidth;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" viewBox="0 0 ${width} 28" role="img" aria-label="${escapeXml(project.fullName)} en RepoRadar">`+
  `<title>${escapeXml(project.fullName)} · RepoRadar</title>`+
  `<rect width="${width}" height="28" rx="4" fill="#0f141b"/>`+
  `<rect x="${leftWidth}" width="${rightWidth}" height="28" rx="4" fill="#151c25"/>`+
  `<rect x="${leftWidth}" width="6" height="28" fill="#151c25"/>`+
  `<g fill="#e8edf3" font-family="Segoe UI, Arial, sans-serif" font-size="11">`+
  `<text x="${leftWidth/2}" y="18" text-anchor="middle" fill="#96a2b1">${label}</text>`+
  `<text x="${leftWidth+rightWidth/2}" y="18" text-anchor="middle">${escapeXml(value)}</text>`+
  `</g></svg>`;
 return {svg,width};
}
