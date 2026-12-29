import {database,$,node,eventDate,photoImage,allRows} from './gallery-common.js?v=1';
const db=database(false),grid=$('vg-album-grid'),photosGrid=$('vg-photos'),dialog=$('vg-viewer');
let albums=[],shown=24,album=null,photos=[],loaded=0,active=0,run=0;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
 const category=$('vg-filter').value,list=albums.filter(a=>(!category||a.category===category)&&(!season.value||season.value===year(a)));grid.replaceChildren(...list.slice(0,shown).map(card));$('vg-more-albums').hidden=list.length<=shown;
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
 const token=++run;album=a;photos=[];loaded=0;photosGrid.replaceChildren();$('vg-albums').hidden=true;$('vg-detail').hidden=false;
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
function back(push=true){run++;album=null;photos=[];photosGrid.replaceChildren();if(dialog.open)dialog.close();$('vg-detail').hidden=true;$('vg-albums').hidden=false;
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
async function view(index){if(!photos.length)return;
 if(index===loaded&&!$('vg-more-photos').hidden){
  const token=run;
  if($('vg-more-photos').disabled)return;
  await morePhotos(token);
  if(token!==run||!dialog.open||index>=loaded||active!==index-1)return;
 }
 active=(index+photos.length)%photos.length;const p=photos[active];$('vg-counter').textContent=(active+1)+' / '+album.photo_count;
 $('vg-view-image').replaceChildren(photoImage(db,p.object_path,album.title+' · Foto '+(active+1),true));$('vg-prev').hidden=photos.length<2;$('vg-next').hidden=photos.length<2;
 if(!dialog.open)dialog.showModal();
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
