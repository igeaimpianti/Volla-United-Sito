import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const origin='https://ceitsxrbpabphfplahve.supabase.co/rest/v1/vu_public_player_profiles';
const headers={apikey:'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b'};
const valid=s=>typeof s==='string' && /^[a-z0-9]+-[a-z0-9-]+$/.test(s);
const validRoster=s=>typeof s==='string' && /^(?:juniores|prima-squadra|[0-9]{4}(?:-[a-z0-9]+)*)$/.test(s);
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const site='https://www.vollaunitedacademy.com';
const roles=new Map([['P','Portiere'],['D','Difensore'],['C','Centrocampista'],['A','Attaccante'],['J','Jolly']]);
const rosterPath=s=>s==='juniores'||s==='prima-squadra'?s+'.html':'categorie/'+s+'.html';
const listStart='<!-- vu:profile-links -->', listEnd='<!-- /vu:profile-links -->';
const tracked='profile-routes.json';
const stamp='<!-- vu:managed-player-profile -->';
const shell=await fs.readFile('scheda.html','utf8');
if(!shell.includes('content="noindex,follow"')||!shell.includes('/scheda-calciatore.js'))throw Error('Profilo senza template o noindex');
// Refresh the script URL for every generated profile when its contents change.
const scriptHash=createHash('sha256').update(await fs.readFile('scheda-calciatore.js')).digest('hex').slice(0,12);
const profileShell=shell.replace(/src="\/scheda-calciatore\.js(?:\?[^"]*)?"/, 'src="/scheda-calciatore.js?v='+scriptHash+'"');
const source=[];
for(let offset=0;;offset+=500){
  const res=await fetch(origin+'?select=profile_slug,roster_slug,first_name,last_name,role_code&order=profile_slug.asc&limit=500&offset='+offset,{headers,signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('Profili pubblici non disponibili: '+res.status);
  const rows=await res.json();
  if(!Array.isArray(rows)||!rows.every(r=>valid(r.profile_slug)&&validRoster(r.roster_slug)&&[r.first_name,r.last_name].every(n=>typeof n==='string'&&n.trim()&&n.length<=120)))throw Error('Elenco profili malformato');
  source.push(...rows);
  if(rows.length<500)break;
}
if(!source.length||new Set(source.map(row=>row.profile_slug)).size!==source.length)throw Error('Elenco vuoto o con nomi duplicati');
const old=JSON.parse(await fs.readFile(tracked,'utf8').catch(e=>{if(e.code==='ENOENT')return '[]';throw e;}));
if(!Array.isArray(old)||!old.every(valid))throw Error('Manifest profili non valido');
const next=new Set(source.map(row=>row.profile_slug));
const rosters=new Map();
const stage=[];
for(const row of source){
  const slug=row.profile_slug;
  const fullName=esc(row.first_name.trim()+' '+row.last_name.trim());
  const team=row.roster_slug==='2021-22'?'2021/22':row.roster_slug.replace(/-/g,' ');
  const roster=rosterPath(row.roster_slug);
  if(!rosters.has(roster)){
    const present=await fs.stat(roster).then(x=>x.isFile()).catch(e=>{if(e.code==='ENOENT')return false;throw e;});
    rosters.set(roster,present?[]:null);
  }
  const links=rosters.get(roster);
  const title=fullName+' | Volla United Academy';
  const role=roles.get(row.role_code);
  const baseShell=profileShell.replace('content="noindex,follow"', 'content="index,follow,noimageindex"')
    .replace('<title>Scheda calciatore | Volla United Academy</title>',
      '<title>'+title+'</title>\n<link rel="canonical" href="'+site+'/'+slug+'/">'+
      '\n<meta name="description" content="Scheda di '+fullName+' nella rosa '+esc(team)+' del Volla United.">')
    .replace('<p class="frame" id="status"',
      '<section class="frame" id="public-summary"><h1>'+fullName+'</h1><p>Volla United · '+esc(team)+(role?' · '+role:'')+'</p></section>'+
      '<p hidden class="frame" id="status"')
    .replace('id="back-roster" href="/squadre.html"', 'id="back-roster" href="/'+roster+'#rosa"');
  if(links)links.push('<li><a href="/'+slug+'/">'+fullName+'</a></li>');
  const name=slug+'/index.html';
  const existing=await fs.readFile(name,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
  // No overwrite of a non-profile page, including in the event of a collision.
  if(existing&&!existing.includes(stamp))throw Error('Un’altra pagina occupa '+name);
  await fs.mkdir(slug,{recursive:true});
  await fs.writeFile(name,(links?baseShell:profileShell)+stamp+'\n');
  stage.push(name);
}
for(const slug of old){
  if(next.has(slug))continue;
  const name=slug+'/index.html';
  const existing=await fs.readFile(name,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
  if(existing.includes(stamp)){await fs.unlink(name);stage.push(name);}
}
const possible=['juniores.html','prima-squadra.html',...(await fs.readdir('categorie')).filter(n=>/^[0-9]{4}(?:-[a-z0-9]+)*\.html$/.test(n)).map(n=>'categorie/'+n)];
for(const file of possible){
  const before=await fs.readFile(file,'utf8');
  const start=before.indexOf(listStart), end=before.indexOf(listEnd);
  if((start<0)!==(end<0)||start>end)throw Error('Segnaposto link profili non valido: '+file);
  const links=rosters.get(file);
  const appendix=links?.length?listStart+'\n<details class="vu-profile-directory" style="margin:1rem auto;max-width:980px;padding:0 1rem"><summary>Schede calciatori</summary><ul>'+links.join('')+'</ul></details>\n'+listEnd:'';
  const clean=start<0?before:before.slice(0,start)+before.slice(end+listEnd.length);
  const anchor=/<\/main>/i.test(clean)?/<\/main>/i:/<footer\b|<\/body>/i;
  if(appendix&&!anchor.test(clean))throw Error('Pagina squadra senza contenitore: '+file);
  const after=appendix?clean.replace(anchor,match=>appendix+match):clean;
  if(after!==before){await fs.writeFile(file,after);stage.push(file);}
}
await fs.writeFile(tracked,JSON.stringify([...next].sort(),null,2)+'\n');
if(process.argv.includes('--stage'))execFileSync('git',['add','-A','--',tracked,...stage]);
console.log(source.length+' schede pubbliche.');
