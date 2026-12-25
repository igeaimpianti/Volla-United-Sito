import {createNewsCarousel} from './news-carousel.js?v=20261225-native';
import {BUCKET,MAX_FILES,fileInfo,fileSize,validAttachments,uploadAttachments,attachmentSection} from './news-attachments.js?v=1';
import {romeInput,fromRomeInput,publicationState,publicationFor,formatRome} from './news-schedule.js?v=1';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const db=createClient('https://ceitsxrbpabphfplahve.supabase.co',"sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b");
const el=id=>document.getElementById(id);
const tell=s=>{el('msg').textContent=s};
let user=null,articles=[],currentImages=[],saving=false,listedScheduled=[],currentAttachments=[],pendingFiles=[],draftId=null;
const categoryName=value=>(value||'').trim().replace(/\s+/g,' ');
const NEW_CATEGORY='__new_category__';
function categoryNames(){const map=new Map();for(const name of [...articles.map(x=>categoryName(x.category)),'Prima Squadra','Juniores','Academy','News'].filter(Boolean)){const key=name.toLocaleLowerCase('it');if(!map.has(key))map.set(key,name)}return [...map.values()].sort((a,b)=>a.localeCompare(b,'it'))}
function syncCategory(){const custom=el('category').value===NEW_CATEGORY;el('new-category').hidden=!custom;el('new-category').disabled=!custom;el('new-category').required=custom;}
function setCategory(value){const match=categoryNames().find(x=>x.toLocaleLowerCase('it')===categoryName(value).toLocaleLowerCase('it'));el('category').value=match||NEW_CATEGORY;el('new-category').value=match?'':value;syncCategory()}
function refreshCategories(){const old=el('category').value===NEW_CATEGORY?el('new-category').value:el('category').value;el('category').replaceChildren(...categoryNames().map(name=>new Option(name,name)),new Option('+ Crea nuova categoria',NEW_CATEGORY));setCategory(old||'News')}
el('category').onchange=()=>{syncCategory();if(el('category').value===NEW_CATEGORY)el('new-category').focus()};

const radios=[...document.querySelectorAll('input[name="publish-mode"]')];
const selectedMode=()=>radios.find(r=>r.checked)?.value||'draft';
function scheduleConfirmation(){
 const result=el('publish-confirmation');if(selectedMode()!=='scheduled'){result.textContent='';return;}
 try{result.textContent='Uscita prevista: '+formatRome(fromRomeInput(el('publish-time').value))+' (ora italiana)';}catch{result.textContent='Scegli una data e un orario validi.';}
}
function syncPublication(){
 const prior=articles.find(x=>x.id===el('articleid').value);
 const disabled=publicationState(prior)==='published';
 const scheduleRadio=radios.find(r=>r.value==='scheduled');
 scheduleRadio.disabled=disabled;
 scheduleRadio.closest('label').title=disabled?'L’articolo è già pubblico: crea un nuovo articolo per programmarlo.':'';
 if(disabled&&scheduleRadio.checked)radios.find(r=>r.value==='now').checked=true;
 const mode=selectedMode(),scheduled=mode==='scheduled',input=el('publish-time');
 el('schedule-fields').hidden=!scheduled;input.required=scheduled;input.disabled=!scheduled;
 if(scheduled){input.min=romeInput(Date.now()+60000);if(!input.value)input.value=romeInput(Date.now()+3600000);}
 el('save-article').textContent=({draft:'Salva bozza',now:'Pubblica articolo',scheduled:'Programma articolo'})[mode];scheduleConfirmation();
}
function setPublication(item){
 const state=publicationState(item);const mode=state==='published'?'now':state;
 radios.find(r=>r.value===mode).checked=true;
 el('publish-time').value=mode==='scheduled'?romeInput(item.published_at):'';
 syncPublication();
}
radios.forEach(r=>r.addEventListener('change',syncPublication));el('publish-time').addEventListener('input',scheduleConfirmation);
function reset(){el('article').reset();el('articleid').value='';currentImages=[];currentAttachments=[];pendingFiles=[];draftId=null;renderThumbs();renderAttachments();setCategory('News');setPublication(null);}
function renderThumbs(){el('thumbs').replaceChildren();for(const url of currentImages){const wrap=document.createElement('div'),img=document.createElement('img'),btn=document.createElement('button');img.src=url;img.alt='Foto articolo';btn.type='button';btn.textContent='Rimuovi';btn.className='mini';btn.onclick=()=>{currentImages=currentImages.filter(x=>x!==url);renderThumbs()};wrap.append(img,btn);el('thumbs').append(wrap)}}
function renderAttachments(){
 const host=el('attachments-list');host.replaceChildren();
 const add=(name,size,pending,onRemove)=>{const row=document.createElement('div');row.className='news-attachment-row';const info=document.createElement('div');info.className='news-attachment-info';const title=document.createElement('strong');title.textContent=name;const meta=document.createElement('small');meta.textContent=fileSize(size)+(pending?' · Da salvare':' · Allegato salvato');info.append(title,meta);const remove=document.createElement('button');remove.type='button';remove.textContent='Rimuovi';remove.onclick=()=>{if(saving)return;onRemove();renderAttachments()};row.append(info,remove);host.append(row)};
 currentAttachments.forEach(item=>add(item.name,item.size,false,()=>{currentAttachments=currentAttachments.filter(x=>x.path!==item.path)}));
 pendingFiles.forEach(file=>add(file.name,file.size,true,()=>{pendingFiles=pendingFiles.filter(x=>x!==file)}));
}
el('attachments').onchange=()=>{try{if(saving)return;const selected=[...el('attachments').files];selected.forEach(fileInfo);if(currentAttachments.length+pendingFiles.length+selected.length>MAX_FILES)throw Error('Massimo 10 allegati per articolo.');pendingFiles.push(...selected);renderAttachments();}catch(e){tell(e.message)}finally{el('attachments').value=''}};
function showPreview(item){
 const modal=el('article-preview'),body=el('article-preview-body');
 body.replaceChildren();
 const tag=(name,cls,value)=>{const node=document.createElement(name);if(cls)node.className=cls;node.textContent=value||'';return node};
 const state=publicationState(item);body.append(tag('div','date',state==='scheduled'?'PROGRAMMATO · '+formatRome(item.published_at):state==='published'?(item.previewOnly?'ANTEPRIMA · PUBBLICA SUBITO':'ARTICOLO PUBBLICATO'):'ANTEPRIMA BOZZA'),tag('h2','news-preview-title',item.title||'Articolo senza titolo'));
 if(item.excerpt)body.append(tag('p','news-preview-lead',item.excerpt));
 const photos=[item.cover_url,...(item.image_urls||[])].filter(Boolean);
 const carousel=createNewsCarousel(photos,item.title||'Anteprima articolo');
 if(carousel)body.append(carousel);
 body.append(tag('div','news-preview-text',item.content||''));
 const files=attachmentSection(db,item.attachments,{articleId:item.id,preview:true});if(files)body.append(files);if(item.pendingFiles?.length){const section=document.createElement('section');section.className='news-attachments';section.append(tag('h2','', 'Allegati da salvare'));for(const file of item.pendingFiles)section.append(tag('p','',file.name+' · '+fileSize(file.size)));body.append(section);}
 modal.showModal();
}
el('article-preview-close').onclick=()=>el('article-preview').close();
el('article-preview').addEventListener('click',e=>{if(e.target===el('article-preview'))el('article-preview').close()});
async function load(){
 const {data,error}=await db.from('news_articles').select('*').order('created_at',{ascending:false});
 if(error)throw error;
 articles=data||[];listedScheduled=articles.filter(x=>publicationState(x)==='scheduled').map(x=>Date.parse(x.published_at));refreshCategories();
 const list=el('articlelist');list.replaceChildren();
 if(!articles.length){list.textContent='Nessun articolo.';return}
 for(const item of articles){
  const row=document.createElement('div');row.className='news-managed-item';
  const info=document.createElement('div');info.className='news-managed-info';
  const title=document.createElement('strong');title.textContent=item.title;
  const mode=publicationState(item);const state=document.createElement('span');state.className='news-managed-status '+mode;state.textContent=mode==='scheduled'?'Programmato · '+formatRome(item.published_at):mode==='published'?'Pubblicato · '+formatRome(item.published_at):'Bozza';
  info.append(title,state);
  const actions=document.createElement('div');actions.className='news-managed-actions';
  const edit=document.createElement('button');edit.type='button';edit.className='news-action edit';edit.textContent='Modifica';
  edit.onclick=()=>{
   if(saving)return;   el('articleid').value=item.id;el('title').value=item.title;el('excerpt').value=item.excerpt;
   el('content').value=item.content;setCategory(item.category||'News');setPublication(item);
   currentImages=[item.cover_url,...(item.image_urls||[])].filter(Boolean);renderThumbs();currentAttachments=validAttachments(item.attachments,item.id);pendingFiles=[];draftId=null;renderAttachments();
   el('images').value='';el('title').scrollIntoView({behavior:'smooth',block:'center'});el('title').focus({preventScroll:true});
   tell('Stai modificando: '+item.title);
  };
  const preview=document.createElement('button');preview.type='button';preview.className='news-action preview';preview.textContent='Anteprima';preview.onclick=()=>showPreview(item);
  const del=document.createElement('button');del.type='button';del.className='news-action delete';del.textContent='Elimina';
  del.onclick=async()=>{
   if(saving)return;   if(!confirm('Eliminare definitivamente l’articolo “'+item.title+'”?'))return;
   del.disabled=true;
   const {error}=await db.from('news_articles').delete().eq('id',item.id);
   if(error){tell('Errore eliminazione: '+error.message);del.disabled=false}
   else{const paths=validAttachments(item.attachments,item.id).map(x=>x.path);if(paths.length){const cleanup=await db.storage.from(BUCKET).remove(paths);if(cleanup.error)console.warn('Pulizia allegati privati:',cleanup.error.message);}if(el('articleid').value===item.id)reset();tell('Articolo eliminato');await load()}
  };
  actions.append(edit,preview,del);row.append(info,actions);list.append(row);
 }
}
async function verify(){const {data:{user:u}}=await db.auth.getUser();if(!u)return;const {data:p,error}=await db.from('profiles').select('role,active').eq('id',u.id).single();if(error||p?.role!=='admin'||!p.active){await db.auth.signOut();tell('Accesso riservato agli amministratori.');return}user=u;el('loginpanel').classList.add('hidden');el('editor').classList.remove('hidden');await load();}
el('login').onsubmit=async e=>{e.preventDefault();try{const name=el('username').value.trim().toLowerCase();const email=name.includes('@')?name:name+'@users.volla.invalid';const {error}=await db.auth.signInWithPassword({email,password:el('password').value});if(error)throw Error('Credenziali non valide');await verify()}catch(e){tell(e.message)}};
el('logout').onclick=async()=>{await db.auth.signOut();location.reload()};
el('new').onclick=()=>{if(!saving)reset()};
el('preview').onclick=()=>{try{const prior=articles.find(x=>x.id===el('articleid').value);const publication=publicationFor(selectedMode(),prior,el('publish-time').value);showPreview({title:el('title').value,excerpt:el('excerpt').value,content:el('content').value,cover_url:currentImages[0]||null,image_urls:currentImages.slice(1),attachments:currentAttachments,pendingFiles,previewOnly:true,...publication});}catch(e){tell(e.message)}};
window.addEventListener('focus',()=>{if(user&&!saving)void load().catch(e=>tell(e.message));});
setInterval(()=>{if(user&&!saving&&document.visibilityState==='visible'&&listedScheduled.some(t=>t<=Date.now()))void load().catch(()=>{});},30000);
el('article').onsubmit=async e=>{e.preventDefault();if(!user||saving)return;const save=el('save-article');save.disabled=true;saving=true;try{
 const id=el('articleid').value||draftId||crypto.randomUUID();draftId=id;const original=articles.find(x=>x.id===id),mode=selectedMode();
 if(currentAttachments.length+pendingFiles.length>MAX_FILES)throw Error('Massimo 10 allegati.');pendingFiles.forEach(fileInfo);
 const publication=publicationFor(mode,original,el('publish-time').value);
 const files=[...el('images').files];for(const file of files){if(file.size>10485760||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Formato o dimensione foto non consentiti');
 const path=user.id+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const {error}=await db.storage.from('volla-news').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});if(error)throw error;currentImages.push(db.storage.from('volla-news').getPublicUrl(path).data.publicUrl)}el('images').value='';renderThumbs();
 const title=el('title').value.trim();
 const baseSlug=title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,65)||'articolo';
 const slug=original?.slug||(articles.some(article=>article.slug===baseSlug)?baseSlug+'-'+crypto.randomUUID().slice(0,6):baseSlug);
 const typedCategory=categoryName(el('category').value===NEW_CATEGORY?el('new-category').value:el('category').value);if(!typedCategory)throw Error('Inserisci una categoria');const category=categoryNames().find(x=>x.toLocaleLowerCase('it')===typedCategory.toLocaleLowerCase('it'))||typedCategory;
 const uploaded=await uploadAttachments(db,id,[...pendingFiles]);
 const attachments=[...currentAttachments,...uploaded];
 const entry={id,title,slug,category,attachments,excerpt:el('excerpt').value.trim(),content:el('content').value.trim(),cover_url:currentImages[0]||null,image_urls:currentImages.slice(1),...publication,author_id:original?.author_id||user.id,updated_at:new Date().toISOString()};
 const req=original?db.from('news_articles').update(entry).eq('id',id):db.from('news_articles').insert(entry);
 const {error}=await req;if(error){
  const check=await db.from('news_articles').select('id,attachments').eq('id',id).maybeSingle();
  if(!check.error){const live=validAttachments(check.data?.attachments,id);const unused=uploaded.filter(x=>!live.some(y=>y.path===x.path)).map(x=>x.path);if(unused.length)await db.storage.from(BUCKET).remove(unused);if(check.data){if(!original)articles.unshift({...entry,...check.data});else Object.assign(original,check.data);el('articleid').value=id;currentAttachments=live;pendingFiles=[];renderAttachments();}}
  else{currentAttachments=attachments;pendingFiles=[];renderAttachments();}
  throw error;
 }
 const oldPaths=validAttachments(original?.attachments,id).filter(x=>!attachments.some(y=>y.path===x.path)).map(x=>x.path);if(oldPaths.length){const cleanup=await db.storage.from(BUCKET).remove(oldPaths);if(cleanup.error)console.warn('Pulizia allegati privati:',cleanup.error.message);}
 tell(mode==='scheduled'?'Articolo programmato per il '+formatRome(publication.published_at)+'.':mode==='now'?'Articolo pubblicato sul sito.':'Bozza salvata.');reset();await load();
 }catch(e){tell('Errore: '+e.message)}finally{save.disabled=false;saving=false}};
verify().catch(e=>tell(e.message));
syncPublication();
