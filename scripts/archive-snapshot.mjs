#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const warn=(...a)=>console.warn('[archive-snapshot]',...a);
try {
 const quelle=process.argv[2]; if(!['champions','comps'].includes(quelle)){warn('Argument muss champions oder comps sein');process.exit(0)}
 const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8')); const version=String(pkg.version||'0.0.0');
 const datum=new Date().toISOString().slice(0,10); const data=path.join(root,'src/data'); const archive=path.join(data,'archive'); const manifestPath=path.join(data,'manifest.json');
 await fs.mkdir(archive,{recursive:true}); let manifest=[];
 try { const parsed=JSON.parse(await fs.readFile(manifestPath,'utf8')); if(Array.isArray(parsed)) manifest=parsed.filter(x=>x&&typeof x==='object'); else warn('Manifest-Wurzel ist kein Array; starte leer'); } catch(e){warn('Manifest fehlt/ungültig; starte leer:',e.message)}
 const files=quelle==='champions'?['champions.json','items.json','traits.json','augments.json']:['comps.json'];
 let set=null; for(const n of (quelle==='champions'?['items.json','champions.json']:['comps.json'])){try{const j=JSON.parse(await fs.readFile(path.join(data,n),'utf8')); if(j?.set!=null){set=j.set;break} if(j?.setName){set=j.setName;break}}catch{}}
 let label;
 const stem=quelle==='comps'?`${datum}_v${version}_comps`:`${datum}_v${version}`;
 let entry=quelle==='comps'?manifest.find(x=>x.quelle==='comps'&&x.datum===datum):null;
 const id=entry?.id||stem; const target=path.join(archive,id); await fs.mkdir(target,{recursive:true});
 let copied=0; for(const name of files){try{await fs.copyFile(path.join(data,name),path.join(target,name));copied++}catch(e){if(e.code==='ENOENT')warn(`Datei fehlt, übersprungen: ${name}`);else throw e}}
 if(!copied){warn('Keine Quelldateien archiviert');}
 label=`${quelle==='comps'?'Comps':'Champions'} · ${datum} · v${version}`;
 const updated={id,datum,version,set,quelle,label}; if(entry) Object.assign(entry,updated); else manifest.unshift(updated);
 manifest.sort((a,b)=>String(b.datum||'').localeCompare(String(a.datum||''))||String(b.version||'').localeCompare(String(a.version||'')));
 for(const source of ['champions','comps']){const chosen=manifest.filter(x=>x.quelle===source); for(const old of chosen.slice(20)){manifest=manifest.filter(x=>x!==old); try{await fs.rm(path.join(archive,String(old.id)),{recursive:true,force:true})}catch(e){warn('Alten Stand nicht löschen:',e.message)}}}
 await fs.writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
} catch(e){warn('Fehler beim Archivieren:',e?.stack||e);}
