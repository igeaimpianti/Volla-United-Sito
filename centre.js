import {categoryKey,matchIdentity} from './match-merge.js?v=1';
const esc=v=>String(v??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
const key=s=>String(s||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
const rome=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'});
const label=new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Rome'});
const date=d=>label.format(new Date(d+'T12:00Z'));
const clock=s=>Math.floor(Math.max(0,s)/60)+':'+String(Math.floor(Math.max(0,s))%60).padStart(2,'0');
const goals=l=>l.events.filter(e=>['goal','against'].includes(e.kind));
const score=l=>['goal','against'].map(kind=>goals(l).filter(e=>e.kind===kind).length);
const minutes=(l,e)=>clock(e.t-(l.events.find(z=>z.kind==='start'&&z.period===e.period)?.t||0));
function time(l){
 if(l.status==='setup')return 'Intervallo';
 const base=l.base-(l.events.find(e=>e.kind==='start'&&e.period===l.period)?.t||0);
 return esc(l.period)+'° '+(l.status==='paused'?'Pausa ':'')+'<time data-offset="'+base+'" data-start="'+(l.status==='run'?Number(l.start):0)+'"></time>'
}
function tick(){
 for(const t of document.querySelectorAll('#fullGames time')){
  const start=+t.dataset.start;
  t.textContent=clock(+t.dataset.offset+(start?(Date.now()-start)/1000:0));
 }
}
function row(g,k,link){
 const live=g.live,away=g.side==='away',opp=String(live?.opponent||g.opponent||'Avversario'),pts=live?score(live):g.score;
 const logo=[[/STADERA/i,'fc-stadera.webp'],[/CAPRESE/i,'caprese-logo.svg'],[/IMBRIANI TEAM/i,'imbriani-team.svg'],[/MARCHESA/i,'ac-marchesa-logo.png'],[/MASSA LUBRENSE/i,'massa-lubrense-transparent.png'],[/^(BOCA ACADEMY|BA PORTICI)$/i,'ba-portici-2021.webp']].find(([re])=>re.test(opp))?.[1];
 const badge='<img src="/assets/logo.webp" alt="">',other=logo?'<img loading="lazy" src="/assets/'+logo+'" alt="">':'<i aria-hidden="true">'+esc(opp.slice(0,1))+'</i>';
 const pair=v=>v&&(away?[v[1],v[0]]:v).join(' – ');
 const line=i=>'<span class="mcLine '+(i?'':'mcClub')+'">'+(i?other:badge)+'<span>'+esc(i?opp:'Volla United')+'</span><b>'+esc(pts?.[i]??'')+'</b></span>';
 const state=live?'Live':g.finished?'Finale':g.waiting?'In attesa':'';
 const details=[
  g.time?'Inizio '+esc(g.time):'Orario non indicato',g.side?(away?'Trasferta':'Casa'):'',
  ['tuttocampo','first-team'].includes(g.source)?'Tuttocampo':g.source==='calendar'?'Calendario di campionato':g.source==='app'?'Volla United Academy':g.kind==='Coppa'?'Coppa':'Prima squadra'
 ].filter(Boolean).join(' · ');
 const extra=live?'<ol>'+live.events.map(e=>'<li><b>'+esc(e.period)+'° T · '+minutes(live,e)+'</b> '+(e.kind==='start'?'Inizio tempo':e.kind==='end'?'Fine tempo':'Gol '+esc(e.kind==='goal'?'Volla United':opp))+'</li>').join('')+'</ol>':'';
 const stats=g.periods?.length?'<div class="mcPeriods">'+g.periods.map((v,i)=>'<div>'+ (i+1)+'° tempo<b>'+pair(v)+'</b></div>').join('')+'<div>Gol totali<b>'+pair(g.goals)+'</b></div></div><p>Il risultato FIGC assegna un punto per ogni tempo vinto e un punto a entrambe le squadre per ogni tempo pareggiato.</p>':'';
 const tournament=g.kind==='TORNEO'&&!live;
 return '<details class="mcRow '+(live?'mcPlaying':'')+'" data-key="'+esc(k)+'"><summary><span class="mcMeta"><strong>'+esc(g.team)+'</strong><span>'+esc(g.kind||'Promozione')+'</span></span>'+
 '<span class="mcState">'+(state?'<b>'+state+'</b>':'')+(live?time(live):esc(g.time||(g.finished||g.waiting?'':'Da definire')))+'</span>'+
 '<span class="mcTeams">'+(tournament?'<strong>'+esc(g.opponent)+'</strong><span>'+(g.place?esc(g.place)+'° posto':'Torneo')+'</span>':line(+away)+line(+!away))+'</span></summary>'+
 '<div class="mcDetail"><p>'+details+'</p>'+(g.waiting?'<p>In attesa di risultato.</p>':'')+stats+extra+
 '<a href="'+link(g.team)+'">Pagina squadra</a>'+(g.url?'<a href="'+esc(g.url)+'">Guarda il replay</a>':'')+'</div></details>';
}
export function centre(host,link,configuredTeams=[]){
 host.innerHTML='<div class="mcTop"><div><h1>Centro partite</h1><p id="mcSync" role="status">Aggiornamento in corso…</p></div><img src="/assets/logo.webp" alt=""></div>'+
 '<div class="mcLayout"><aside class="mcSidebar"><button type="button" class="mcCategoryToggle" aria-expanded="false" aria-controls="mcCategories"><span>Categoria</span><strong id="mcSelected">Tutte le categorie</strong><i aria-hidden="true">⌄</i></button><nav id="mcCategories" aria-label="Categorie"></nav></aside><div class="mcMain"><div class="mcBar"><nav aria-label="Stato delle partite">'+[['all','Tutte'],['live','Live'],['next','Prossime'],['done','Risultati'],['waiting','In attesa']].map(([v,t])=>'<button data-status="'+v+'" aria-pressed="'+(v==='all')+'">'+t+' <span></span></button>').join('')+'</nav>'+
 '<div class="mcFilters"><input type="search" aria-label="Cerca squadra o torneo" placeholder="Cerca squadra o torneo"><input type="date" aria-label="Data partita"><select aria-label="Campo"><option value="">Tutti i campi</option><option value="home">Casa</option><option value="away">Trasferta</option></select><button id="mcReset">Azzera</button></div></div><div id="mcList"></div></div></div>';
 const side=host.querySelector('select'),[search,day]=host.querySelectorAll('input'),tabs=host.querySelectorAll('[data-status]'),list=host.querySelector('#mcList'),sync=host.querySelector('#mcSync'),categories=host.querySelector('#mcCategories'),selectedLabel=host.querySelector('#mcSelected'),toggle=host.querySelector('.mcCategoryToggle');
 let status='all',team=categoryKey(new URLSearchParams(location.search).get('categoria')),data=[],last='',known='',failed=false;
 const selectedName=()=>configuredTeams.concat(data.map(g=>g.team)).find(n=>categoryKey(n)===team)||'Tutte le categorie';
 function sidebar(){
  const map=new Map(configuredTeams.concat(data.map(g=>g.team)).map(n=>[categoryKey(n),n.toUpperCase()]));
  const counts=new Map(),lives=new Map();
  for(const g of data){const k=categoryKey(g.team);counts.set(k,(counts.get(k)||0)+1);if(g.live)lives.set(k,(lives.get(k)||0)+1)}
  const section=n=>n==='PRIMASQUADRA'?'Prima squadra':n==='JUNIORES'||/^201[0-3]/.test(n)?'Settore agonistico':'Gruppo base';
  const btn=(k,n)=>'<button type="button" data-category="'+esc(k)+'" aria-pressed="'+(team===k)+'"><span>'+esc(n)+'</span>'+(lives.get(k)?'<i class="mcLiveCount">● '+lives.get(k)+'</i>':'')+'<b>'+ (k?counts.get(k)||0:data.length)+'</b></button>';
  let markup=btn('','Tutte le categorie');
  for(const title of ['Prima squadra','Settore agonistico','Gruppo base']){
   const names=[...map].filter(([k])=>section(k)===title).sort((a,b)=>a[1].localeCompare(b[1],'it',{numeric:true}));
   if(names.length)markup+='<h3>'+title+'</h3>'+names.map(([k,n])=>btn(k,n)).join('');
  }
  if(markup!==known){known=markup;categories.innerHTML=markup;}
  selectedLabel.textContent=selectedName().toUpperCase();
 }
 function chooseTeam(k){
  team=k;status='all';day.value=side.value=search.value='';const u=new URL(location.href);if(k)u.searchParams.set('categoria',k.toLowerCase());else u.searchParams.delete('categoria');history.replaceState(null,'',u);toggle.setAttribute('aria-expanded','false');sidebar();render();
 }
 toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
 categories.onclick=e=>{const b=e.target.closest('[data-category]');if(b)chooseTeam(b.dataset.category)};
 function render(){
  const today=rome.format(new Date());
  const filtered=data.filter(g=>(!team||team===categoryKey(g.team))&&(!side.value||side.value===g.side)&&(!day.value||day.value===g.day)&&key([g.team,g.opponent,g.kind,g.live?.opponent].join(' ')).includes(key(search.value)));
  const parts={live:[],next:[],done:[],waiting:[]};
  for(const g of filtered){
   const section=g.live?'live':g.finished?'done':g.day<today?'waiting':'next';
   parts[section].push({...g,waiting:section==='waiting'});
  }
  for(const tab of tabs){
   const val=tab.dataset.status;
   tab.setAttribute('aria-pressed',String(status===val));
   tab.querySelector('span').textContent=val==='all'?filtered.length:parts[val].length;
  }
  const names={live:'In diretta',next:'In programma',done:'Risultati',waiting:'In attesa di risultato'};
  let text='';
  for(const part of status==='all'?['live','next','waiting','done']:[status]){
   if(!parts[part].length)continue;
   text+='<h2>'+names[part]+'</h2>';
   let prev='',same=new Map();
   for(const g of parts[part].sort((a,b)=>(a.day.localeCompare(b.day)*(['done','waiting'].includes(part)?-1:1))||(a.time||'99').localeCompare(b.time||'99')||a.team.localeCompare(b.team))){
    if(prev!==g.day){prev=g.day;text+='<h3>'+date(g.day)+'</h3>'}
    const id=matchIdentity(g);same.set(id,(same.get(id)||0)+1);
    text+=row(g,id+'|'+same.get(id),link);
   }
  }
  if(!text)text='<p class="mcEmpty">'+(failed?'Aggiornamento non disponibile. Riprovo automaticamente.':status==='live'?'Nessuna partita in diretta per questa selezione.':'Nessuna partita per i filtri selezionati.')+'</p>';
  if(text!==last){
   const opened=new Set(Array.from(list.querySelectorAll('details[open]'),el=>el.dataset.key));
   const focus=document.activeElement?.closest('.mcRow')?.dataset.key;
   list.innerHTML=text;last=text;
   for(const el of list.querySelectorAll('details')){
    if(opened.has(el.dataset.key))el.open=true;
    if(focus===el.dataset.key)el.querySelector('summary').focus({preventScroll:true});
   }
   tick();
  }
 }
 for(const b of tabs)b.onclick=()=>{status=b.dataset.status;render()};
 for(const field of [side,search,day])field.oninput=render;
 host.querySelector('#mcReset').onclick=()=>chooseTeam('');
 setInterval(tick,1000);
 return (games,offline)=>{
  data=games;failed=offline;
  if(team&&!configuredTeams.concat(games.map(g=>g.team)).some(n=>categoryKey(n)===team))team='';
  sidebar();
  sync.textContent=offline?'Connessione assente · dati non aggiornati':'Aggiornato alle '+new Date().toLocaleTimeString('it-IT',{timeZone:'Europe/Rome'});
  render();
 };
}
