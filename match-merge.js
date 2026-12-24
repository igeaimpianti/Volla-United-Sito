// Keep independent Academy callups independent; reconcile only calendar copies.
const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export const categoryKey=s=>fold(s).replace(/[^A-Z0-9]/g,'');
const compact=s=>fold(s).replace(/[^A-Z0-9]/g,'');
const aliases={GOLDSOCCER:'GOLDENSOCCER',STADERA:'STADERA',FCSTADERA:'STADERA',GBCAPRESE:'CAPRESE',BAPORTICI2021:'BAPORTICI',OSSERVANZASOCCER:'OSSERVANZA',ACADEMYJUVESTABIA:'JUVESTABIAACADEMY',CASAREA:'REALCASAREA',ATLETICOPORTICI2009:'ATLETICOPORTICI',MPSANGIORGIO:'SANGIORGIO',NAPOLICAMPANIATDG:'NAPOLICAMPANIA'};
function club(s){
 let t=fold(s).replace(/[.’']/g,'').replace(/\b(?:ASD|SSD|SRL|ARL|AC|FC|GB|USD|POLISPORTIVA)\b/g,' ').replace(/\bASSOCIAZIO(?:NE)?\b/g,' ').replace(/\s+/g,' ').trim();
 return aliases[compact(t)]||compact(t);
}
function coreClub(s){const t=club(s).replace(/(?:SQ|SQUADRA)[A-Z]$/,'').replace(/CALCIO$/,'');return aliases[t]||t}
export function competition(g){
 const s=compact(String(g.kind||'').split('·')[0]);
 if(s.startsWith('COPPA'))return 'COPPA';
 if(s.startsWith('PROMOZIONE'))return 'PROMOZIONE';
 if(s.startsWith('CAMPIONATO'))return categoryKey(g.team)==='PRIMASQUADRA'?'PROMOZIONE':'CAMPIONATO';
 return s;
}
export function normalized(g){
 const day=String(g.day||'').slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00Z'))||!g.team||!g.opponent)return null;
 return {...g,day,team:String(g.team).trim(),opponent:String(g.opponent).trim()};
}
const season=g=>g.season|| (Number(g.day.slice(5,7))>=7?g.day.slice(0,4)+'/'+String(Number(g.day.slice(0,4))+1).slice(-2):String(Number(g.day.slice(0,4))-1)+'/'+g.day.slice(2,4));
export function matchIdentity(g){
 if(g.fixtureKey)return g.source+'|'+g.fixtureKey;
 // Official rounds are stable when shifted; distinguish competition, home/away and opponent.
 if(g.source!=='app'&&(g.round!=null||g.leg!=null))return [g.source,categoryKey(g.team),competition(g),season(g),g.round??g.leg,club(g.opponent),g.side||''].join('|');
 return [g.source,categoryKey(g.team),g.day,g.time||'',competition(g),club(g.opponent),g.side||''].join('|');
}
function similarity(a,b){
 if(categoryKey(a.team)!==categoryKey(b.team)||competition(a)!==competition(b)||!competition(a)||/^(AMICHEVOLE|TORNEO)/.test(competition(a)))return null;
 if(a.side&&b.side&&a.side!==b.side)return null;
 if(a.round!=null&&b.round!=null&&String(a.round)!==String(b.round))return null;
 if(a.leg!=null&&b.leg!=null&&String(a.leg)!==String(b.leg))return null;
 const x=club(a.opponent),y=club(b.opponent),cx=coreClub(a.opponent),cy=coreClub(b.opponent);
 const exact=x&&x===y;
 // Permit explicit legal-name/squad suffix variants only if one side has the shorter unqualified name.
 const variant=cx&&cx===cy&&(x===cx||y===cy);
 if(!exact&&!variant)return null;
 const days=Math.abs(Date.parse(a.day)-Date.parse(b.day))/86400000;
 if(days>7)return null;
 const ta=String(a.time||'').match(/^\d\d:\d\d/)?.[0],tb=String(b.time||'').match(/^\d\d:\d\d/)?.[0];
 return (exact?100:75)+(days===0?45:0)+(ta&&tb&&ta===tb?35:0)+(a.side&&b.side?5:0)-days*3;
}
function uniqueById(rows){
 const map=new Map(),out=[];
 for(const raw of rows){const g=normalized(raw);if(!g)continue;
  // Old app feed has no identifier; never silently collapse such rows.
  if(g.source==='app'&&!g.fixtureKey){out.push(g);continue;}
  const id=matchIdentity(g),old=map.get(id);
  if(!old||g.live||g.finished&&!old.finished||!old.finished&&!old.live)map.set(id,g);
 }
 return [...out,...map.values()];
}
function reconcile(primary,secondary){
 const matches=new Map(),used=new Set();
 const uniqueBest=xs=>{const sorted=xs.sort((a,b)=>b.s-a.s);return sorted.length&&(!sorted[1]||sorted[0].s>sorted[1].s)?sorted[0]:null};
 // Match one-to-one; do not erase a distinct fixture when multiple candidates are tied.
 let changed=true;
 while(changed){changed=false;
  for(let i=0;i<primary.length;i++){if(matches.has(i))continue;
   const candidates=secondary.flatMap((b,j)=>{if(used.has(j))return [];const s=similarity(primary[i],b);return s==null?[]:[{j,s}]});
   const best=uniqueBest(candidates);if(!best)continue;
   const back=uniqueBest(primary.flatMap((a,k)=>{if(matches.has(k))return [];const s=similarity(a,secondary[best.j]);return s==null?[]:[{i:k,s}]}));
   if(back?.i!==i)continue;
   matches.set(i,best.j);used.add(best.j);changed=true;
  }
 }
 return [...primary.map((a,i)=>{if(!matches.has(i))return a;const b=secondary[matches.get(i)];
  // The actual Academy record takes precedence, including a shifted date/time and completed result.
  const winner=a.source==='app'?a:b.source==='app'?b:(a.finished&&!b.finished?a:b.finished&&!a.finished?b:a);
  return {...winner,round:winner.round??(winner===a?b.round:a.round),url:winner.url||(winner===a?b.url:a.url)};
 }),...secondary.filter((_,j)=>!used.has(j))];
}
export function mergeFixtures(rows,official=[]){
 const all=uniqueById([...rows,...official]);
 const app=all.filter(x=>x.source==='app');
 const calendars=all.filter(x=>x.source!=='app');
 // Reconcile public calendars from different sources before pairing with Academy.
 let external=[];
 for(const source of [...new Set(calendars.map(x=>x.source))])external=reconcile(external,calendars.filter(x=>x.source===source));
 return reconcile(app,external);
}
