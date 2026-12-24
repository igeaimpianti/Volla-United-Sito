import {database,$,node,eventDate,today,photoImage,allRows,optimizePhoto} from './gallery-common.js?v=1';
const db=database(true),root=$('vg-admin-app'),form=$('vg-album-form'),list=$('vg-admin-list'),photoList=$('vg-admin-photos');
let user=null,albums=[],photos=[],current=null,busy=false;
const tell=s=>$('vg-message').textContent=s;
const ensure=r=>{if(r.error)throw Error(r.error.message||'Operazione non riuscita');return r.data};
const currentAlbum=()=>albums.find(a=>a.id===current);
function btn(label,fn,cls=''){const b=node('button',cls,label);b.type='button';b.onclick=()=>void fn();return b}
function busyState(value){busy=value;for(const e of root.querySelectorAll('button,input,textarea'))e.disabled=value;syncControls()}
function syncControls(){
 const a=currentAlbum();$('vg-photo-editor').hidden=!a;
 $('vg-save').textContent=a?'Salva modifiche':'Crea album in bozza';
 $('vg-publish').disabled=busy||!a||!photos.length||!$('vg-consent').checked;
 $('vg-hide').disabled=busy||!a?.published;$('vg-delete').disabled=busy||!a;
 $('vg-upload').disabled=busy||!a||!$('vg-files').files.length;
 if(a){const drafts=photos.filter(p=>!p.published).length;
  $('vg-publication-status').textContent=(a.published?'Album pubblicato':'Album in bozza, non visibile sul sito')+' · '+photos.length+' foto · '+drafts+' nuove foto in bozza.';}
}
async function work(fn){if(busy||!user)return;busyState(true);try{await fn()}catch(e){tell(e.message||'Operazione non riuscita. Riprova.')}finally{busyState(false)}}
async function loadAlbums(){
 albums=await allRows(()=>db.from('vu_gallery_album_cards').select('*').order('event_date',{ascending:false}).order('created_at',{ascending:false}).order('id'));
 list.replaceChildren();if(!albums.length)list.append(node('p','vg-note','Nessun album. Creane uno per iniziare.'));
 for(const a of albums){const b=btn('',()=>work(()=>select(a.id)));b.setAttribute('aria-pressed',String(a.id===current));b.append(node('b','',a.title),node('small','',a.category+' · '+a.photo_count+' foto · '+(a.published?'Pubblicato':'Bozza')));list.append(b)}
}
function reset(){
 current=null;photos=[];form.reset();$('vg-event-date').value=today();$('vg-category').value='Academy';$('vg-form-title').textContent='Nuovo album';$('vg-files').value='';$('vg-consent').checked=false;photoList.replaceChildren();
 for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed','false');syncControls();
}
async function select(id){
 await loadAlbums();const a=albums.find(x=>x.id===id);if(!a){reset();return;}
 current=id;$('vg-title').value=a.title;$('vg-description').value=a.description||'';$('vg-category').value=a.category;$('vg-event-date').value=a.event_date;$('vg-form-title').textContent='Modifica album';$('vg-consent').checked=false;$('vg-files').value='';
 for(const [i,b] of [...list.querySelectorAll('button')].entries())b.setAttribute('aria-pressed',String(albums[i]?.id===id));
 photos=await allRows(()=>db.from('vu_gallery_photos').select('*').eq('album_id',id).order('is_cover',{ascending:false}).order('created_at').order('id'));renderPhotos();syncControls();
}
function renderPhotos(){
 photoList.replaceChildren();for(const p of photos){
  const card=node('div','vg-admin-photo');card.append(photoImage(db,p.object_path,'Foto album'),node('small','',(p.is_cover?'★ Copertina · ':'')+(p.published?'Foto pubblicabile':'In bozza')));
  if(!p.is_cover)card.append(btn('Imposta copertina',()=>work(async()=>{ensure(await db.rpc('vu_gallery_cover',{album_in:current,photo_in:p.id}));await select(current);tell('Copertina aggiornata.')})));
  card.append(btn('Rimuovi foto',()=>{if(confirm('Rimuovere questa foto dall’album?'))return work(async()=>{
   ensure(await db.from('vu_gallery_photos').delete().eq('id',p.id));const r=await db.storage.from('volla-gallery').remove([p.object_path]);await select(current);
   tell(r.error?'Foto rimossa dalla galleria; il file privato non è stato cancellato.':'Foto rimossa.');
  })}));photoList.append(card);
 }
}
async function verify(){
 const {data:{user:u},error}=await db.auth.getUser();if(error||!u){tell('Accedi con il tuo account amministratore.');return}
 const {data:p,error:roleError}=await db.from('profiles').select('role,active').eq('id',u.id).single();
 if(roleError||p?.role!=='admin'||!p.active){await db.auth.signOut();tell('Accesso riservato agli amministratori.');return}
 user=u;$('vg-login-panel').hidden=true;root.hidden=false;reset();await loadAlbums();tell('');
}
$('vg-login').onsubmit=async e=>{e.preventDefault();const submit=e.target.querySelector('button');submit.disabled=true;
 try{const name=$('vg-username').value.trim().toLowerCase(),email=name.includes('@')?name:name+'@users.volla.invalid';const {error}=await db.auth.signInWithPassword({email,password:$('vg-password').value});if(error)throw Error('Credenziali non valide');$('vg-password').value='';await verify()}catch(err){tell(err.message)}finally{submit.disabled=false}};
$('vg-logout').onclick=async()=>{if(busy)return;await db.auth.signOut();location.reload()};
$('vg-new').onclick=()=>{if(busy)return;reset();$('vg-title').focus()};
form.onsubmit=e=>{e.preventDefault();void work(async()=>{
 const entry={title:$('vg-title').value.trim(),category:$('vg-category').value.trim(),description:$('vg-description').value.trim(),event_date:$('vg-event-date').value};if(!entry.title||!entry.category)throw Error('Inserisci titolo e categoria.');
 if(current){ensure(await db.from('vu_gallery_albums').update(entry).eq('id',current));await select(current);tell('Album aggiornato.');}
 else{const record=ensure(await db.from('vu_gallery_albums').insert(entry).select('id').single());await select(record.id);tell('Album creato in bozza. Ora puoi aggiungere le foto.');}
})};
$('vg-files').onchange=syncControls;$('vg-consent').onchange=syncControls;
$('vg-upload').onclick=()=>work(async()=>{
 const id=current,files=[...$('vg-files').files];if(!id||!files.length)return;
 if(files.length>30)throw Error('Seleziona fino a 30 foto alla volta.');
 let success=0,failures=0;
 for(let i=0;i<files.length;i++){
  const photoId=crypto.randomUUID(),path=id+'/'+photoId+'.jpg';tell('Caricamento foto '+(i+1)+' di '+files.length+'…');
  try{
   const blob=await optimizePhoto(files[i]);ensure(await db.storage.from('volla-gallery').upload(path,blob,{contentType:'image/jpeg',cacheControl:'120',upsert:false}));
   try{ensure(await db.from('vu_gallery_photos').insert({id:photoId,album_id:id,object_path:path}));success++}
   catch(e){await db.storage.from('volla-gallery').remove([path]);throw e}
  }catch{failures++}
 }
 await select(id);tell(success+' foto aggiunte in bozza.'+(failures?' '+failures+' non caricate: riprova in JPG, PNG o WebP.':''));
});
$('vg-publish').onclick=()=>{if(!current||!$('vg-consent').checked||!confirm('Confermi la pubblicazione sul sito di tutte le foto di questo album? Le fotografie saranno visibili a chiunque.'))return;return work(async()=>{const id=current;ensure(await db.rpc('vu_gallery_publish',{album_in:id}));await select(id);tell('Album e foto pubblicati nella Galleria fotografica.');})};
$('vg-hide').onclick=()=>{if(!current||!confirm('Ritirare questo album dalla galleria pubblica? Le foto resteranno archiviate in area riservata.'))return;return work(async()=>{const id=current;ensure(await db.from('vu_gallery_albums').update({published:false}).eq('id',id));await select(id);tell('Album ritirato dal sito; fotografie conservate.');})};
$('vg-delete').onclick=()=>{if(!current||!confirm('Eliminare definitivamente questo album e le sue fotografie?'))return;return work(async()=>{const id=current,paths=photos.map(p=>p.object_path);ensure(await db.from('vu_gallery_albums').delete().eq('id',id));let fail=false;for(let i=0;i<paths.length;i+=50){const r=await db.storage.from('volla-gallery').remove(paths.slice(i,i+50));if(r.error)fail=true}reset();await loadAlbums();tell(fail?'Album rimosso; alcuni file privati non sono stati cancellati.':'Album eliminato.');})};
$('vg-event-date').value=today();void verify().catch(()=>tell('Verifica accesso non disponibile. Riprova.'));
