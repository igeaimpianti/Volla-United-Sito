const $=s=>document.querySelector(s), api='https://ceitsxrbpabphfplahve.supabase.co/rest/v1/',headers={apikey:'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b','Content-Type':'application/json'};
const html=x=>String(x??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';');
const safe=x=>/^https:\/\//i.test(x||'')?html(x):'';
const slug=x=>String(x||'').toLowerCase().replace(/[ /]/g,'-');
const group=$('#vpTeam')?.dataset.group,home=$('#homeGames'),full=$('#fullGames'),media=$('#vpPhotos'),tv=$('#vpTV'),trial=$('#prova');
const roman=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'}).format(d);
let today=roman(new Date());const date=d=>d?.slice(0,10).split('-').reverse().join('/');
const title=t=>'<h2>'+html(t)+'</h2>',wrap=t=>'<div class="vp">'+t+'</div>';
async function request(path,data){
 const r=await fetch(api+path,{headers,cache:'no-store',signal:AbortSignal.timeout(11000),...(data?{method:'POST',body:JSON.stringify(data)}:{})});
 if(!r.ok)throw Error('Servizio non disponibile');return r.json();
}
const rpc=(name,data={})=>request('rpc/vu_'+name,data);
let features=[],games=[],league=[],stories=[],offline=false;
const opts=items=>[...new Set(items.filter(Boolean))].sort().map(x=>'<option>'+html(x)+'</option>').join('');
const teams=['2010 REGIONALI','2010 PROVINCIALI','2011 REGIONALI','2011 PROVINCIALI','2012 REGIONALI','2012 PROVINCIALI','2013 REGIONALI','2013 PROVINCIALI','2014','2015 NERA','2015 ROSSA','2016 Nera','2016 Rossa','2017','2018','2019','2020','2021/22','JUNIORES','PRIMA SQUADRA'];
const existing=teams.filter(x=>!['2011 PROVINCIALI','JUNIORES','PRIMA SQUADRA'].includes(x));
const link=g=>existing.map(slug).includes(slug(g))?'/categorie/'+slug(g)+'.html':slug(g)==='juniores'?'/juniores.html':slug(g)==='prima-squadra'?'/prima-squadra.html':'/squadre.html';
const coaches={'2017':'Ciro Igea e Alessandro Fiore','2018':'Antonio Cocchio','2019':'Antonio Leopoldo','2020':'Antonio Leopoldo','2016-nera':'Alessandro Fiore','2016-rossa':'Giuseppe Santaniello','2013-provinciali':'Alessandro Fiore'};
if(trial){
 trial.innerHTML=wrap(('<h1>Richiedi una prova</h1><p>Scegli l’annata per conoscere il gruppo e lascia il tuo recapito. La società ti contatterà per concordare giorno e orario.</p>')+'<form><label>Anno di nascita<select required name="year"><option value="">Scegli l’annata</option>'+opts(Array.from({length:13},(_,i)=>2010+i))+'</select></label><div id="vpGuide"></div><label>Telefono del genitore<input required type="tel" autocomplete="tel" name="phone" maxlength="20"></label><label><input required type="checkbox"> Sono un adulto e chiedo alla Volla United Academy di ricontattarmi per la prova.</label><p>Solo la società riceverà il recapito e l’annata. Cancellazione automatica dopo 30 giorni. Per informazioni o cancellazione scrivi a ssdvollaunitedacademy@gmail.com.</p><button>Invia richiesta</button> <a href="https://wa.me/393347993365">Preferisci WhatsApp?</a><p role="status"></p></form>');
 const form=trial.querySelector('form'),status=form.querySelector('[role=status]'),send=form.querySelector('button');
 form.year.onchange=()=>{$('#vpGuide').innerHTML=form.year.value?existing.filter(t=>t.startsWith(form.year.value==='2022'?'2021':form.year.value)).map(t=>'<p><a href="'+link(t)+'">'+t+'</a> '+html(coaches[slug(t)]||'')+'</p>').join(''):''};
 form.onsubmit=async e=>{e.preventDefault();const phone=form.phone.value.replace(/[\s()-]/g,'');if(!/^\+?\d{8,15}$/.test(phone)){status.textContent='Verifica il numero di telefono.';return}
 send.disabled=true;status.textContent='Invio…';try{await rpc('web_trial',{yr_in:+form.year.value,phone_in:phone});form.reset();form.year.onchange();status.textContent='Richiesta ricevuta. La società ti ricontatterà per concordare la prova.'}catch{status.textContent='Invio non confermato. Riprova o contattaci su WhatsApp.'}finally{send.disabled=false}};
 if(location.hash==='#prova')trial.scrollIntoView();
}
function clock(n){n=Math.max(0,Math.floor(n||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
function card(g){
 const live=g.live,events=live?.events||[],goals=events.filter(e=>['goal','against'].includes(e.kind)),origin=p=>+events.find(x=>x.period===p&&x.kind==='start')?.t||0;
 const score=live?[goals.filter(e=>e.kind==='goal').length,goals.filter(e=>e.kind==='against').length]:g.score;
 const away=g.side==='away',a='Volla United',b=html(live?.opponent||g.opponent);
 if(g.place&&!live)return '<article><small>'+date(g.day)+'</small><a href="'+link(g.team)+'">'+html(g.team)+'</a><div>'+b+' · '+html(g.place)+'° posto</div></article>';
 const info=live?.status==='setup'?'<strong class="vpRed">Intervallo</strong>':live?'<strong class="vpRed">'+(live.status==='run'?'● LIVE':'PAUSA')+' · '+html(live.period)+'° tempo <time data-base="'+(+live.base-origin(live.period))+'" data-start="'+(live.status==='run'?+live.start:0)+'"></time></strong>':'';
 return '<article><small>'+date(g.day)+'　'+html(g.time||'Orario da definire')+'　'+(away?'Trasferta':g.side==='home'?'Casa':'')+'</small><a href="'+link(g.team)+'">'+html(g.team)+'</a>'+info+'<div class="vpScore"><span>'+(away?b:a)+'</span><b>'+(score?(away?[...score].reverse():score).join(' – '):'VS')+'</b><span>'+(away?a:b)+'</span></div>'+(live?'<details><summary>Cronaca</summary>'+ (goals.map(e=>'<p>'+html(e.period)+'° · '+clock(e.t-origin(e.period))+'　Gol '+(e.kind==='goal'?a:b)+'</p>').join('')||'Nessun gol')+'</details>':'')+'</article>';
}
function tick(){document.querySelectorAll('.vp time').forEach(t=>{const start=+t.dataset.start;t.textContent=clock(+t.dataset.base+(start?Math.max(0,(Date.now()-start)/1000):0))})}
function fixtures(rows){
 league=rows.filter(m=>/VOLLA\s*UNITED/i.test(m.homeTeam+' '+m.awayTeam)&&m.date).map(m=>{
 const away=/VOLLA\s*UNITED/i.test(m.awayTeam),s=m.score?.match(/^\s*(\d+)\s*[-–:]\s*(\d+)\s*$/);
 return {team:'PRIMA SQUADRA',finished:!!s,kind:m.leg?'Coppa':'Promozione',side:away?'away':'home',day:m.date,time:m.time,opponent:(away?m.homeTeam:m.awayTeam).replace(/^.*\bSTADERA\b.*$/i,'F.C. Stadera'),score:s?(away?[s[2],s[1]]:s.slice(1)):null,url:m.youtubeId?'https://www.youtube.com/watch?v='+m.youtubeId:''}
 });draw();
}
function calendar(el){
 el.innerHTML=wrap((group?title('Calendario e risultati'):'<h1>Centro Partite</h1>')+'<div class="vpFilter">'+(group?'':'<select aria-label="Categoria"><option value="">Tutte le categorie</option>'+opts(teams)+'</select>')+'<select aria-label="Periodo"><option value="next">Prossime gare</option><option value="week">Questo weekend</option><option value="past">Risultati</option><option value="">Tutte le date</option></select><select aria-label="Campo"><option value="">Casa e trasferta</option><option value="home">Casa</option><option value="away">Trasferta</option></select><input aria-label="Data gara" type="date"><button>Azzera filtri</button></div><div class="vpGrid" id="vpRows"></div><p id="vpMsg"></p>');
 el.querySelector('.vpFilter').onchange=e=>{if(e.target.type==='date')el.querySelector('[aria-label=Periodo]').value='';draw()};
 el.querySelector('button').onclick=()=>{el.querySelectorAll('select').forEach(x=>x.selectedIndex=0);el.querySelector('input').value='';draw()};
}
let renderCentre,started=false,youth=[];
const clubKey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
 .replace(/\b(?:U1[4-9]|UNDER ?1[4-9]|A\.?S\.?D|S\.?S\.?D|S\.?R\.?L|F\.?C)\b/g,'').replace(/[^A-Z0-9]/g,'');
function sameFixture(a,b){
 if(slug(a.team)!==slug(b.team)||/AMICHEVOLE|TORNEO|COPPA/i.test(a.kind||''))return false;
 const diff=Math.abs(Date.parse(a.day)-Date.parse(b.day))/86400000;
 if(diff>3)return false;
 const x=clubKey(a.opponent),y=clubKey(b.opponent);
 const same=x&&y&&(x===y||(Math.min(x.length,y.length)>=6&&(x.includes(y)||y.includes(x))));
 return same||(!diff&&/^CAMPIONATO/i.test(a.kind||''));
}
function combined(){
 const upcoming=youth.filter(f=>f.day>=today&&!games.some(g=>sameFixture(g,f)));
 return [...games,...upcoming,...league.filter(l=>!games.some(g=>g.day===l.day&&slug(g.team)==='prima-squadra'))];
}
function draw(){
 today=roman(new Date());
 if(full){
  if(renderCentre&&started)renderCentre(combined(),offline);
  return;
 }
 if(home){
  const one=new Map();
  for(const g of combined().filter(g=>g.live||(!g.finished&&g.day>=today)).sort((a,b)=>Number(!!b.live)-Number(!!a.live)||(a.day+(a.time||'99')).localeCompare(b.day+(b.time||'99')))){
   const id=slug(g.team);
   if(!one.has(id)&&(id!=='prima-squadra'||g.live||g.source==='app'))one.set(id,g);
  }
  $('.vpMatch').hidden=one.has('prima-squadra');
  const data=JSON.stringify([...one.values()]);
  if(home.dataset.last!==data){
   home.dataset.last=data;
   home.innerHTML=one.size?wrap('<a href="/calendario.html">Centro Partite</a><div class="vpGrid">'+[...one.values()].map(card).join('')+'</div>'):'';
  }
  tick();return
 }
 if(!$('#vpRows'))return;
 const choose=s=>$('.vpFilter [aria-label="'+s+'"]')?.value||'',team=group||slug(choose('Categoria')),period=choose('Periodo'),side=choose('Campo'),day=choose('Data gara');
 const sun=new Date(today+'T12:00Z');sun.setUTCDate(sun.getUTCDate()+(7-sun.getUTCDay())%7);const end=roman(sun);sun.setUTCDate(sun.getUTCDate()-2);
 const list=combined().filter(g=>(!team||slug(g.team)===team)&&(!side||g.side===side)&&(!day||g.day===day)&&(period==='next'?g.day>=today&&!g.finished:period==='week'?g.day>=roman(sun)&&g.day<=end:period==='past'?g.finished:true)).sort((a,b)=>(a.day+(a.time||'')).localeCompare(b.day+(b.time||''))*(period==='past'?-1:1));

 const show=(el,content)=>{if(!el||el._rendered===content)return;const open=[...el.querySelectorAll('details')].map(x=>x.open);el.innerHTML=content;el._rendered=content;el.querySelectorAll('details').forEach((x,i)=>x.open=!!open[i])};
 show($('#vpRows'),list.filter(g=>!g.live||side||day||team||period).map(card).join(''));
 $('#vpMsg').textContent=offline?'Aggiornamento dall’app non disponibile.':list.length?'':'Nessuna gara pubblicata per questa selezione.';
 const live=side||day||team||period?[]:games.filter(g=>g.live);
 show($('#vpLive'),live.length?wrap(title('Volla Live')+'<div class="vpGrid">'+live.map(card).join('')+'</div>'):'');tick();
}
if(group){
 $('#vpTeam').innerHTML='<div id="vpLive"></div><div id="vpCalendar"></div><div id="vpExtras"></div>';
 if(existing.map(slug).includes(group))rpc('public_team_group_photo',{p_slug:group}).then(src=>{if(/^data:image\/webp;base64,[a-z0-9+/]+=*$/i.test(src||'')){const pic=new Image();pic.src=src;pic.alt='Squadra '+group;pic.className='vpGroup';$('.vu-team-hero')?.after(pic)}}).catch(()=>{});
}
if(full||group){
 if(full)import('./centre.js?v=2').then(m=>{renderCentre=m.centre(full,link);draw()}).catch(()=>{full.textContent='Centro Partite non disponibile. Ricarica la pagina.'});
 else {calendar($('#vpCalendar'));draw();setInterval(tick,1000)}
 window.addEventListener('vuCalendar',e=>fixtures(e.detail));
}
async function loadSchedules(){
 try{
  const [d,cup]=await Promise.all([fetch('/site-data.json',{cache:'no-cache'}).then(r=>r.json()),home?null:fetch('/first-team-cup.json').then(r=>r.json()).catch(()=>null)]);
  youth=Array.isArray(d.youthCalendar)?d.youthCalendar:[];
  if(home){draw();return}
  const rows=d.firstTeam.fullCalendar.slice();
  if(cup?.status==='scheduled'&&cup.date>=today&&!rows.some(m=>m.date===cup.date&&/VOLLA UNITED/i.test(m.homeTeam+' '+m.awayTeam)))rows.push({...cup,time:cup.timeProvisional?cup.time+' (da confermare)':cup.time});
  fixtures(rows);
 }catch{if(full&&!league.length&&!document.querySelector('#scheduleError')){
   const p=document.createElement('p');p.id='scheduleError';p.textContent='Calendari di campionato temporaneamente non disponibili.';full.after(p);
 }return}
 document.querySelector('#scheduleError')?.remove();
}
if(home||full||group){
 loadSchedules();
 setInterval(()=>{if(!document.hidden)loadSchedules()},600000);
}
const relevant=f=>!group||slug(f.team)===group;
const feature=f=>'<article>'+(safe(f.url)&&['Foto','Staff'].includes(f.kind)?'<img loading="lazy" src="'+safe(f.url)+'" alt="'+html(f.title)+'">':'')+'<small>'+html(f.team||f.kind)+'</small><h3>'+html(f.title)+'</h3><p>'+html(f.body)+'</p>'+(safe(f.url)&&!['Staff','Foto'].includes(f.kind)?'<a href="'+safe(f.url)+'" rel="noopener" target="_blank">'+(f.kind==='Video'?'Guarda il video':'Scopri di più')+'</a>':'')+'</article>';
const block=(label,items)=>items.length?wrap(title(label)+'<div class="vpGrid">'+items.map(feature).join('')+'</div>'):'';
function gallery(el,items){
 const season=x=>{const d=new Date(x.created),y=d.getFullYear()-(d.getMonth()<6?1:0);return y+'/'+(y+1)};
 el.innerHTML=wrap('<div class="vpFilter"><select aria-label="Stagione"><option value="">Tutte le stagioni</option>'+opts(items.map(season))+'</select><select aria-label="Gruppo"><option value="">Tutti i gruppi</option>'+opts(items.map(x=>x.team))+'</select><input type="search" aria-label="Evento" placeholder="Cerca evento"></div><div class="vpGrid"></div>');
 const [yr,team,query]=el.querySelectorAll('select,input'),grid=el.querySelector('.vpGrid');
 function render(){
  const list=items.filter(x=>(!yr.value||season(x)===yr.value)&&(!team.value||x.team===team.value)&&x.title.toLowerCase().includes(query.value.toLowerCase()));
  grid.innerHTML=list.map((f,i)=>'<button data-img="'+i+'"><img loading="lazy" src="'+safe(f.url)+'" alt=""><small>'+html(f.team)+' · '+date(f.created)+'</small>'+html(f.title)+'</button>').join('')||'<p>Nessun contenuto disponibile.</p>';
  grid.onclick=e=>{const b=e.target.closest('button');if(!b)return;let i=+b.dataset.img;
   const box=document.createElement('dialog');box.className='vpViewer';document.body.append(box);
   box.innerHTML='<button>Chiudi ×</button><div><img></div><p></p><nav><button aria-label="Precedente">←</button><button>Zoom</button><button>Scarica</button><button>Condividi</button><button aria-label="Successiva">→</button></nav>';
   const [close,prev,zoom,save,share,next]=box.querySelectorAll('button'),pic=box.querySelector('img');
   let scale=1,dist=0;
   function resize(n){scale=Math.max(1,Math.min(4,n));pic.style.width=scale*100+'%';pic.style.maxHeight=scale===1?'62dvh':'none'}
   function show(n){i=(n+list.length)%list.length;pic.src=list[i].url;pic.alt=list[i].title;box.querySelector('p').textContent=(i+1)+' / '+list.length+' · '+pic.alt;resize(1)}
   pic.ontouchmove=e=>{if(e.touches.length!==2)return;e.preventDefault();const [a,b]=e.touches,d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(dist)resize(scale*d/dist);dist=d};pic.ontouchend=()=>dist=0;
   close.onclick=()=>box.close();box.onclose=()=>box.remove();prev.onclick=()=>show(i-1);next.onclick=()=>show(i+1);zoom.onclick=()=>resize(scale===1?2:1);
   box.onkeydown=e=>{if(e.key==='ArrowRight')next.click();if(e.key==='ArrowLeft')prev.click()};
   share.onclick=async()=>{try{if(navigator.share)await navigator.share({title:pic.alt,url:pic.src});else{await navigator.clipboard.writeText(pic.src);share.textContent='Link copiato'}}catch{}};
   save.onclick=async()=>{try{const r=await fetch(pic.src);if(!r.ok)throw Error();const blob=await r.blob();if(!/^image\/(jpeg|png|webp)$/.test(blob.type))throw Error();const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Volla-United-'+(i+1)+'.'+blob.type.split('/')[1];a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}catch{const a=document.createElement('a');a.href=pic.src;a.textContent='Apri la foto per salvarla';a.target='_blank';box.querySelector('p').replaceChildren(a)}};
   show(i);box.showModal();
  }
 }
 el.oninput=render;render();
}
function editorial(){
 const by=k=>features.filter(f=>f.kind===k&&relevant(f));
 if(home){
  $('#vpHistory').innerHTML=block('La nostra storia',[{kind:'2026/27',title:'Dai primi calci alla Promozione',body:'A Volla, la prima stagione dell’Academy riunisce i bambini dei primi calci, il settore agonistico, la Juniores e la prima squadra. Il 20 dicembre è la data scelta per il primo Natale rossonero al Madrigal.'},...by('Storia')])+block('Palmarès',by('Palmarès'));
  $('#staff .shell')?.insertAdjacentHTML('beforeend',block('Conosci i mister',by('Staff')));
 }
 if($('#vpPartners'))$('#vpPartners').innerHTML=block('Insieme al Volla',by('Partner'));
 if(tv){
  tv.innerHTML=block('Video dal campo',by('Video'))+wrap('<input type="search" aria-label="Cerca replay" placeholder="Cerca avversario o data">');
  const input=tv.querySelector('input');input.oninput=()=>document.querySelectorAll('.match-replay-card').forEach(c=>c.style.display=c.textContent.toLowerCase().includes(input.value.toLowerCase())?'':'none');
  new MutationObserver(input.oninput).observe($('#match-replays-list'),{childList:true});
 }
 const photos=by('Foto').filter(f=>safe(f.url));
 if(group){
  const articles=stories.filter(s=>slug(s.category)===group||new RegExp('(^|[^0-9])'+group.replaceAll('-','[ /-]')+'([^0-9]|$)','i').test(s.title)).map(s=>({title:s.title,body:s.excerpt,url:location.origin+'/news.html?articolo='+encodeURIComponent(s.slug)}));
  $('#vpExtras').innerHTML=block('Dal gruppo',by('News').concat(articles))+block('Staff tecnico',by('Staff'))+block('Video',by('Video'))+(photos.length?'<div id="vpAlbum"></div>':'')+wrap('<a href="/media.html">Tutti gli album</a>　<a href="/replay-partite.html">Volla United TV</a>');
  if(photos.length)gallery($('#vpAlbum'),photos);
 }
 if(media){
  const seen=new Set(),items=photos.concat(stories.flatMap(s=>[s.cover_url,...(s.image_urls||[])].map(url=>({url,title:s.title,team:s.category,created:s.published_at||s.created_at}))));
  gallery(media,items.filter(x=>safe(x.url)&&!seen.has(x.url)&&seen.add(x.url)));
 }
}
let busy=false;
async function refresh(){
 if(busy||!(home||group||full))return;
 busy=true;
 try{
  const data=await rpc('web_scores');
  if(!Array.isArray(data))throw Error();
  games=data.map(g=>{
   if(['TORNEO FIGC','FIGC'].includes(g.kind)&&g.periods?.length){
    g.goals=g.score;
    g.score=g.periods.reduce(([a,b],[x,y])=>[a+Number(x>=y),b+Number(y>=x)],[0,0]);
   }
   return g;
  });
  offline=false;
 }catch{offline=true}
 finally{busy=false;started=true;draw()}
}
async function boot(){
 const scores=refresh();
 await Promise.all([!full?rpc('web_feed').then(d=>features=d.features||[]).catch(()=>{}):null,media||group?request('news_articles?select=title,slug,category,excerpt,cover_url,image_urls,published_at,created_at&published=eq.true&published_at=lte.now&order=published_at.desc&limit=100').then(r=>stories=r).catch(()=>{}):null]);
 editorial();await scores;
 if(home||group||full){
  let timer;
  const poll=async()=>{clearTimeout(timer);if(!document.hidden)await refresh();clearTimeout(timer);timer=setTimeout(poll,games.some(g=>g.live)?6000:full?15000:30000)};
  timer=setTimeout(poll,games.some(g=>g.live)?6000:15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});window.addEventListener('online',poll);
 }
}
if(!trial)boot();
if(home)setInterval(tick,1000);
if(home||trial||group)rpc('web_staff').then(rows=>{
 if(!Array.isArray(rows))return;
 for(const k of Object.keys(coaches))delete coaches[k];
 for(const row of rows)for(const t of row.teams){const key=slug(t);coaches[key]=[coaches[key],row.coach].filter(Boolean).join(' e ')}
 const list=$('#staff .shell > div:nth-child(2)');
 if(home&&list)list.innerHTML=rows.map(r=>'<article><small>ALLENATORE</small><h3>'+html(r.coach)+'</h3>'+r.teams.map(t=>'<a href="'+link(t)+'">'+html(t)+'</a>').join(' · ')+'</article>').join('');
 if(group&&$('#coaches'))$('#coaches').innerHTML=rows.filter(r=>r.teams.some(t=>slug(t)===group)).map(r=>'<div class="coach"><small>ALLENATORE</small><h3>'+html(r.coach)+'</h3></div>').join('')||'<p>Staff in aggiornamento</p>';
 if(trial)trial.querySelector('select').onchange();
}).catch(()=>{});

function openRoster(){
 if(!group||location.hash!=='#rosa')return;
 const tab=$('[data-match="rosa"],[data-tab="rosa"],[data-ju-tab="Rosa"]');
 if(tab&&tab.getAttribute('aria-selected')!=='true')tab.click();
 const target=tab?.parentElement||$('#rosa');
 if($('#rosa'))$('#rosa').style.scrollMarginTop='155px';
 if(target){target.style.scrollMarginTop='135px';target.scrollIntoView({block:'start',behavior:'instant'})}
}
window.addEventListener('hashchange',openRoster);
openRoster();
