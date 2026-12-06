import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const origin='https://ceitsxrbpabphfplahve.supabase.co/rest/v1/vu_public_player_profiles';
const headers={apikey:'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b'};
const valid=s=>typeof s==='string' && /^[a-z0-9]+-[a-z0-9-]+$/.test(s);
const tracked='profile-routes.json';
const stamp='<!-- vu:managed-player-profile -->';
const shell=await fs.readFile('scheda.html','utf8');
if(!shell.includes('content="noindex,follow"')||!shell.includes('/scheda-calciatore.js'))throw Error('Profilo senza template o noindex');
// Keep the pilot's assets current even after scheduled page regeneration.
const scriptHash=createHash('sha256').update(await fs.readFile('scheda-calciatore.js')).digest('hex').slice(0,12);
const pilotShell=shell.replace(/src="\/scheda-calciatore\.js(?:\?[^"]*)?"/, 'src="/scheda-calciatore.js?v='+scriptHash+'"');
const source=[];
for(let offset=0;;offset+=500){
  const res=await fetch(origin+'?select=profile_slug&order=profile_slug.asc&limit=500&offset='+offset,{headers,signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('Profili pubblici non disponibili: '+res.status);
  const rows=await res.json();
  if(!Array.isArray(rows)||!rows.every(r=>valid(r.profile_slug)))throw Error('Elenco profili malformato');
  source.push(...rows.map(r=>r.profile_slug));
  if(rows.length<500)break;
}
if(!source.length||new Set(source).size!==source.length)throw Error('Elenco vuoto o con nomi duplicati');
const old=JSON.parse(await fs.readFile(tracked,'utf8').catch(e=>{if(e.code==='ENOENT')return '[]';throw e;}));
if(!Array.isArray(old)||!old.every(valid))throw Error('Manifest profili non valido');
const next=new Set(source);
const stage=[];
for(const slug of source){
  const name=slug+'/index.html';
  const existing=await fs.readFile(name,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
  // No overwrite of a non-profile page, including in the event of a collision.
  if(existing&&!existing.includes(stamp))throw Error('Un’altra pagina occupa '+name);
  await fs.mkdir(slug,{recursive:true});
  await fs.writeFile(name,(slug==='gabriele-igea'?pilotShell:shell)+stamp+'\n');
  stage.push(name);
}
for(const slug of old){
  if(next.has(slug))continue;
  const name=slug+'/index.html';
  const existing=await fs.readFile(name,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
  if(existing.includes(stamp)){await fs.unlink(name);stage.push(name);}
}
await fs.writeFile(tracked,JSON.stringify(source.sort(),null,2)+'\n');
if(process.argv.includes('--stage'))execFileSync('git',['add','-A','--',tracked,...stage]);
console.log(source.length+' schede pubbliche.');
