export type Dependency={name:string;version:string;kind:"runtime"|"development";manifest:string;sourceUrl:string};

const REQUIREMENT=/^([A-Za-z0-9][A-Za-z0-9_.-]*)(?:\[[^\]]+\])?\s*(==|~=|>=|<=|>|<|!=)?\s*([A-Za-z0-9.+!*_-]+)?/;

function parseRequirement(line:string,kind:"runtime"|"development",path:string,url:string):Dependency|null{
 const trimmed=line.split(";")[0].trim();
 if(!trimmed||trimmed.startsWith("#")||trimmed.startsWith("-"))return null;
 const match=REQUIREMENT.exec(trimmed);
 if(!match||!match[1])return null;
 return {name:match[1],version:(match[2]??"")+(match[3]??"unspecified"),kind,manifest:path,sourceUrl:url};
}

function parseRequirements(text:string,path:string,url:string){
 const rows:Dependency[]=[];
 // Une líneas continuadas con barra invertida antes de analizarlas.
 const joined=text.replace(/\\\r?\n/g," ");
 for(const raw of joined.split(/\r?\n/)){
  const line=raw.split(/\s+#/)[0];
  const dep=parseRequirement(line,"runtime",path,url);
  if(dep)rows.push(dep);
 }
 return rows;
}

function parsePyproject(text:string,path:string,url:string){
 const rows:Dependency[]=[];
 let section="",inProjectDeps=false;
 const addQuoted=(line:string,kind:"runtime"|"development")=>{
  for(const m of line.matchAll(/["']([^"']+)["']/g)){const dep=parseRequirement(m[1],kind,path,url);if(dep)rows.push(dep);}
 };
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();
  if(!line||line.startsWith("#"))continue;
  const header=/^\[([^\]]+)\]$/.exec(line);
  if(header){section=header[1].trim();inProjectDeps=false;continue;}
  if(section==="project"){
   if(/^dependencies\s*=\s*\[/.test(line)){
    const sameLine=line.replace(/^dependencies\s*=\s*\[/,"");
    const closes=sameLine.includes("]");
    addQuoted(sameLine,"runtime");
    inProjectDeps=!closes;
    continue;
   }
   if(inProjectDeps){
    if(line.startsWith("]")){inProjectDeps=false;continue;}
    addQuoted(line,"runtime");
   }
   continue;
  }
  if(/^project\.optional-dependencies$/.test(section)){
   const m=/^([A-Za-z0-9_.-]+)\s*=\s*\[/.exec(line);
   if(m)addQuoted(line.slice(m[0].length),"runtime");
   continue;
  }
  if(/^tool\.poetry(\.group\.[^.]+)?\.(dev-)?dependencies$/.test(section)){
   const kind=section.includes("dev")||section.includes(".group.")?"development":"runtime";
   const m=/^([A-Za-z0-9_.-]+)\s*=\s*(?:"([^"]+)"|\{[^}]*version\s*=\s*"([^"]+)")/.exec(line);
   if(m&&m[1]!=="python")rows.push({name:m[1],version:m[2]??m[3]??"unspecified",kind,manifest:path,sourceUrl:url});
  }
 }
 return rows;
}

function parseGoMod(text:string,path:string,url:string){
 const rows:Dependency[]=[];
 let inRequire=false;
 for(const raw of text.split(/\r?\n/)){
  const line=raw.replace(/\/\/.*$/,"").trim();
  if(!line)continue;
  if(/^require\s*\($/.test(line)){inRequire=true;continue;}
  if(inRequire&&line===")"){inRequire=false;continue;}
  const target=inRequire?line:/^require\s+(.+)$/.exec(line)?.[1];
  if(!target)continue;
  const m=/^([\w./~-]+)\s+(v[^\s]+)$/.exec(target.trim());
  if(m)rows.push({name:m[1],version:m[2],kind:"runtime",manifest:path,sourceUrl:url});
 }
 return rows;
}

function parseCargo(text:string,path:string,url:string){
 const rows:Dependency[]=[];
 let section="";
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();
  if(!line||line.startsWith("#"))continue;
  const header=/^\[([^\]]+)\]$/.exec(line);
  if(header){section=header[1].trim();continue;}
  // Tablas con formato [dependencies.serde] seguidas de version = "...".
  const table=/^(?:.*\.)?(dev-|build-)?dependencies\.([A-Za-z0-9_-]+)$/.exec(section);
  if(table){
   const version=/^version\s*=\s*"([^"]+)"/.exec(line)?.[1];
   if(version){
    const kind=table[1]==="dev-"?"development":"runtime";
    rows.push({name:table[2],version,kind,manifest:path,sourceUrl:url});
    continue;
   }
   const workspace=/^workspace\s*=\s*true$/.test(line);
   if(workspace){
    const kind=table[1]==="dev-"?"development":"runtime";
    rows.push({name:table[2],version:"workspace",kind,manifest:path,sourceUrl:url});
   }
   continue;
  }
  if(!/^(?:.*\.)?(dev-|build-)?dependencies$/.test(section))continue;
  const kind=section.includes("dev-")?"development":"runtime";
  const m=/^([\w-]+)\s*=\s*(?:"([^"]+)"|\{([^}]*)\})/.exec(line);
  if(!m)continue;
  let version=m[2]??"unspecified";
  if(!m[2]&&m[3]){
   const inner=/version\s*=\s*"([^"]+)"/.exec(m[3])?.[1];
   version=inner??(/workspace\s*=\s*true/.test(m[3])?"workspace":"unspecified");
  }
  rows.push({name:m[1],version,kind,manifest:path,sourceUrl:url});
 }
 return rows;
}

function parsePom(text:string,path:string,url:string){
 const rows:Dependency[]=[];
 const properties=new Map<string,string>();
 for(const block of text.matchAll(/<properties>([\s\S]*?)<\/properties>/g)){
  for(const prop of block[1].matchAll(/<([A-Za-z0-9_.-]+)>([^<]*)<\/\1>/g))properties.set(prop[1],prop[2].trim());
 }
 const resolve=(value:string)=>value.replace(/\$\{([^}]+)\}/g,(whole,key:string)=>properties.get(key)??whole);
 for(const block of text.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)){
  const body=block[1];
  const group=/<groupId>\s*([^<\s]+)\s*<\/groupId>/.exec(body)?.[1];
  const artifact=/<artifactId>\s*([^<\s]+)\s*<\/artifactId>/.exec(body)?.[1];
  if(!group||!artifact)continue;
  const rawVersion=/<version>\s*([^<\s]+)\s*<\/version>/.exec(body)?.[1];
  const version=rawVersion?resolve(rawVersion):"managed";
  const scope=/<scope>\s*([^<\s]+)\s*<\/scope>/.exec(body)?.[1];
  rows.push({name:group+":"+artifact,version,kind:scope==="test"?"development":"runtime",manifest:path,sourceUrl:url});
 }
 return rows;
}

export function parseManifest(path:string,text:string,url:string):Dependency[]{
 try{
  if(path==="package.json"){
   const value=JSON.parse(text) as Record<string,unknown>;
   const rows:Dependency[]=[];
   for(const [group,kind] of [["dependencies","runtime"],["devDependencies","development"],["optionalDependencies","runtime"]] as const){
    const v=value[group];
    if(v&&typeof v==="object"&&!Array.isArray(v))for(const [name,version] of Object.entries(v))if(typeof version==="string")rows.push({name,version,kind,manifest:path,sourceUrl:url});
   }
   return rows;
  }
  if(path==="requirements.txt")return parseRequirements(text,path,url);
  if(path==="pyproject.toml")return parsePyproject(text,path,url);
  if(path==="go.mod")return parseGoMod(text,path,url);
  if(path==="Cargo.toml")return parseCargo(text,path,url);
  if(path==="pom.xml")return parsePom(text,path,url);
  return [];
 }catch{
  // Un manifiesto malformado no debe interrumpir la inspección del resto.
  return [];
 }
}
