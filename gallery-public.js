import {database,$,node,eventDate,allRows} from './gallery-common.js?v=1';
const db=database(false),grid=$('vg-album-grid'),photosGrid=$('vg-photos'),dialog=$('vg-viewer');
let albums=[],shown=24,album=null,photos=[],loaded=0,active=0,run=0;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Keep signed links in memory only, with a margin before expiry.
const links=new Map();
function source(path){
 const entry=links.get(path);
 if(entry?.until>Date.now())return entry.url;
 for(const [key,item] of links)if(item.until<=Date.now())links.delete(key);
 const url=db.storage.from('volla-gallery').createSignedUrl(path,180).then(({data,error})=>{
  if(error||!data?.signedUrl)throw Error('Foto non disponibile');
  return data.signedUrl;
 }).catch(error=>{if(links.get(path)?.url===url)links.delete(path);throw error});
 links.set(path,{until:Date.now()+150000,url});
 return url;
}
const nearby=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting)e.target.prepare();
},{rootMargin:'240px'}):null;
function photoImage(client,path,alt){
 const img=node('img','vg-loading');img.alt=alt;img.decoding='async';
 let pending;
 img.prepare=(priority=false)=>{
  nearby?.unobserve(img);
  if(priority)img.fetchPriority='high';
  if(!pending)pending=(async()=>{
   for(let attempt=0;attempt<2;attempt++){
    if(!path)break;
    try{
     img.src=await source(path);
     await img.decode();
     img.className='vg-ready';return true;
    }catch{links.delete(path)}
   }
   img.className='vg-failed';img.alt='Foto non disponibile';pending=null;return false;
  })();
  return pending;
 };
 if(nearby)nearby.observe(img);else void img.prepare();
 return img;
}
function clearImages(box){
 box.querySelectorAll('img').forEach(img=>nearby?.unobserve(img));
 box.replaceChildren();
}
function card(a){
 const button=node('button','vg-album');button.type='button';
 const cover=node('div','vg-cover'),count=node('span','vg-count',a.photo_count+' foto');cover.append(photoImage(db,a.cover_path,'Copertina: '+a.title),count);
 const copy=node('div','vg-album-copy');copy.append(node('small','',a.category+' · '+eventDate(a.event_date)),node('h3','',a.title));
 if(a.description)copy.append(node('p','',a.description));copy.append(node('b','','Sfoglia le foto'));button.append(cover,copy);
 button.onclick=()=>openAlbum(a.id,true);return button;
}
const season=node('select');
season.setAttribute('aria-label','Stagione sportiva');
$('vg-filter').after(season);
function year(a){
 const y=Number(a.event_date?.slice(0,4))-(Number(a.event_date?.slice(5,7))<7);
 return y>0?y+'/'+(y+1):'';
}
season.onchange=()=>{shown=24;list()};
function list(){
 const category=$('vg-filter').value,list=albums.filter(a=>(!category||a.category===category)&&(!season.value||season.value===year(a)));clearImages(grid);grid.replaceChildren(...list.slice(0,shown).map(card));$('vg-more-albums').hidden=list.length<=shown;
 $('vg-list-status').textContent=list.length?'':'Non ci sono ancora album pubblicati per questa selezione. I nuovi ricordi saranno qui.';
}
async function loadAlbums(){
 try{albums=await allRows(()=>db.from('vu_gallery_album_cards').select('id,title,description,category,event_date,published,photo_count,cover_path').eq('published',true).order('event_date',{ascending:false}).order('created_at',{ascending:false}).order('id'));
  const opts=[...new Set(albums.map(a=>a.category))].sort((a,b)=>a.localeCompare(b,'it'));$('vg-filter').replaceChildren(new Option('Tutte le categorie',''),...opts.map(s=>new Option(s,s)));
  const years=[...new Set(albums.map(year).filter(Boolean))];
  season.replaceChildren(new Option('Tutte le stagioni',''),...years.map(y=>new Option(y,y)));
  season.hidden=years.length<2;$('vg-filter').hidden=opts.length<2;list();
  const id=new URL(location.href).searchParams.get('album');if(id&&UUID.test(id))await openAlbum(id,false);
 }catch{$('vg-list-status').textContent='Galleria temporaneamente non disponibile. Ricarica la pagina per riprovare.'}
}
async function openAlbum(id,push){
 const a=albums.find(x=>x.id===id);if(!a){$('vg-list-status').textContent='Questo album non è disponibile o non è più pubblicato.';return}
 const token=++run;album=a;photos=[];loaded=0;clearImages(photosGrid);$('vg-albums').hidden=true;$('vg-detail').hidden=false;
 $('vg-album-meta').textContent=a.category+' · '+eventDate(a.event_date)+' · '+a.photo_count+' foto';$('vg-album-title').textContent=a.title;$('vg-album-description').textContent=a.description||'';
 $('vg-photo-status').textContent='Caricamento foto…';$('vg-more-photos').hidden=true;
 if(push){const u=new URL(location.href);u.searchParams.set('album',id);history.pushState(null,'',u)}
 $('vg-detail').scrollIntoView({block:'start'});await morePhotos(token);
}
async function morePhotos(token=run){
 if(!album)return;const id=album.id,btn=$('vg-more-photos');btn.disabled=true;
 try{
  const {data,error}=await db.from('vu_gallery_photos').select('id,object_path,is_cover,created_at').eq('album_id',id).eq('published',true).order('is_cover',{ascending:false}).order('created_at').order('id').range(loaded,loaded+23);
  if(token!==run)return;if(error)throw error;
  for(const p of data||[]){const i=photos.length;photos.push(p);const b=node('button','vg-photo');b.type='button';b.setAttribute('aria-label','Apri foto '+(i+1));b.append(photoImage(db,p.object_path,album.title+' · Foto '+(i+1)));b.onclick=()=>view(i);photosGrid.append(b)}
  loaded=photos.length;btn.hidden=loaded>=album.photo_count||!data||data.length<24;$('vg-photo-status').textContent=loaded?'':'Nessuna foto pubblicata.';
 }catch{if(token===run)$('vg-photo-status').textContent='Impossibile caricare le foto. Riprova.'}
 finally{btn.disabled=false}
}
function back(push=true){run++;album=null;photos=[];clearImages(photosGrid);if(dialog.open)dialog.close();$('vg-detail').hidden=true;$('vg-albums').hidden=false;
 if(push){const u=new URL(location.href);u.searchParams.delete('album');history.pushState(null,'',u)}$('vg-albums').scrollIntoView({block:'start'})}
const share=node('button','vg-btn','Condividi album');
$('vg-back').after(share);
share.onclick=async()=>{
 const url=location.href;
 try{
  if(navigator.share)await navigator.share({title:album.title,url});
  else{await navigator.clipboard.writeText(url);share.textContent='Link copiato';setTimeout(()=>share.textContent='Condividi album',1800)}
 }catch(e){if(e.name!=='AbortError')prompt('Copia il link',url)}
};
let frame=0;
const stage=$('vg-view-image'),caption=node('div','vg-caption'),notice=node('button','vg-retry','Riprova');
notice.hidden=true;notice.onclick=()=>view(active);
stage.after(notice,caption);
dialog.addEventListener('close',()=>{
 if(dialog.open)return;
 frame++;stage.replaceChildren();dialog.style.removeProperty('--progress');
});
async function view(index){if(!photos.length)return;
 if(index===loaded&&!$('vg-more-photos').hidden){
  const token=run;
  if($('vg-more-photos').disabled)return;
  await morePhotos(token);
  if(token!==run||!dialog.open||index>=loaded||active!==index-1)return;
 }
 active=(index+photos.length)%photos.length;const ticket=++frame,i=active;
 const images=photosGrid.querySelectorAll('img'),img=images[i];
 $('vg-prev').hidden=photos.length<2;$('vg-next').hidden=photos.length<2;
 notice.hidden=true;caption.textContent=album.title;
 if(!dialog.open)dialog.showModal();
 stage.setAttribute('aria-busy','true');
 const ready=await img.prepare(true);
 if(ticket!==frame||!dialog.open)return;
 stage.setAttribute('aria-busy','false');
 $('vg-counter').textContent=(i+1)+' / '+album.photo_count;
 dialog.style.setProperty('--progress',100*(i+1)/album.photo_count+'%');
 if(!ready){stage.replaceChildren();notice.hidden=false;return}
 const full=img.cloneNode(false);full.className='vg-full';
 stage.replaceChildren(full);
 if(!navigator.connection?.saveData){
  images[i+1]?.prepare();images[i-1]?.prepare();
 }
}
$('vg-filter').onchange=()=>{shown=24;list()};$('vg-more-albums').onclick=()=>{shown+=24;list()};$('vg-more-photos').onclick=()=>morePhotos();$('vg-back').onclick=()=>back();$('vg-close').onclick=()=>dialog.close();$('vg-prev').onclick=()=>view(active-1);$('vg-next').onclick=()=>view(active+1);
dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight')view(active+1);if(e.key==='ArrowLeft')view(active-1)});dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
let swipe;
dialog.addEventListener('touchstart',e=>{if(e.touches.length>1)swipe=null},{passive:true});
$('vg-view-image').addEventListener('pointerdown',e=>{if(e.isPrimary&&e.pointerType!=='mouse')swipe=[e.clientX,e.clientY]});
$('vg-view-image').addEventListener('pointerup',e=>{if(!swipe||window.visualViewport?.scale>1)return;const dx=e.clientX-swipe[0],dy=e.clientY-swipe[1];swipe=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.3)view(active+(dx<0?1:-1))});
$('vg-view-image').addEventListener('pointercancel',()=>swipe=null);
window.addEventListener('popstate',()=>{const id=new URL(location.href).searchParams.get('album');if(id&&UUID.test(id))void openAlbum(id,false);else back(false)});
void loadAlbums();
