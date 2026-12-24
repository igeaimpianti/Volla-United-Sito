(() => {
 'use strict';
 const endpoint='https://ceitsxrbpabphfplahve.supabase.co/rest/v1/rpc/vu_public_team_group_photo';
 const headers={'Content-Type':'application/json','apikey':'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b'};
 const grid=document.querySelector('#teams-grid');
 if(!grid)return;
 const seen=new WeakSet(), fetched=new Map();let queue=[],running=0;
 const allow=/^(?:20\d\d(?:-(?:regionali|provinciali|rossa|nera|22))?|juniores|prima-squadra)$/;
 const safe=/^data:image\/webp;base64,[a-z0-9+/]+=*$/i;
 function slug(card){
  if(card.dataset.slug)return card.dataset.slug;
  const href=card.getAttribute('href')||'';
  const byHref=href.match(/^\/categorie\/([^/]+)\.html$/)?.[1];
  const val=(byHref||[card.dataset.year,card.dataset.group].filter(Boolean).join('-')).toLowerCase().replace('/','-');
  return ['2021','2022'].includes(val)?'2021-22':val;
 }
 function decorate(card){
  const photo=card.querySelector('img'),year=card.querySelector('.year'),kicker=card.querySelector('.kicker'),name=card.querySelector('.name'),arrow=card.querySelector('.card-arrow');
  if(!photo||!name||card.classList.contains('team-card-editorial'))return;
  const art=document.createElement('span'),copy=document.createElement('span');
  art.className='team-card-art';copy.className='team-card-copy';
  if(year)art.append(year);
  art.append(photo);
  if(kicker)copy.append(kicker);
  copy.append(name);
  if(arrow)copy.append(arrow);
  card.replaceChildren(art,copy);card.classList.add('team-card-editorial');
 }
 async function fetchPhoto(key){
  if(!fetched.has(key)){
   fetched.set(key,(async()=>{
    try{
     const r=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({p_slug:key}),cache:'no-store'});
     if(!r.ok)return '';
     const data=await r.json();return typeof data==='string'&&data.length<=240000&&safe.test(data)?data:'';
    }catch{return '';}
   })());
  }
  return fetched.get(key);
 }
 async function load(card){
  if(!card.isConnected)return;
  const key=slug(card);
  if(!allow.test(key))return;
  const data=await fetchPhoto(key);if(!data||!card.isConnected)return;
  const old=card.querySelector('.team-card-art img');if(!old)return;
  const photo=new Image();photo.alt='Foto di squadra Volla United '+(card.querySelector('.name')?.innerText||key).replace(/\s+/g,' ').trim();
  photo.className='team-group-cover';photo.width=700;photo.height=487;photo.decoding='async';photo.src=data;
  try{await photo.decode();}catch{return;}
  if(card.isConnected&&!card.classList.contains('has-team-group-cover')){old.replaceWith(photo);card.classList.add('has-team-group-cover');}
 }
 function pump(){
  while(running<3&&queue.length){running++;load(queue.shift()).finally(()=>{running--;pump();});}
 }
 function enqueue(card){queue.push(card);pump();}
 const io='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){io.unobserve(entry.target);enqueue(entry.target);}
 },{rootMargin:'150px'}):null;
 function scan(){
  for(const card of grid.querySelectorAll('.team-card'))if(!seen.has(card)){seen.add(card);if(!card.dataset.slug)decorate(card);if(io)io.observe(card);else enqueue(card);}
 }
 new MutationObserver(scan).observe(grid,{childList:true});
 scan();
})();
