import {setArticleHref} from './news-schedule.js?v=1';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const db=createClient('https://ceitsxrbpabphfplahve.supabase.co',"sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b",{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const root=document.getElementById('vu-home-news-grid');
const featuredCovers=new Map([
 ['volla-united-cuore-e-carattere-battuto-il-b-a-portici-2021-per-3-','/assets/volla-portici-2026-12-13-wide.webp']
]);
if(root){
 const {data,error}=await db.from('news_articles').select('id,slug,title,excerpt,content,cover_url,category,published_at,created_at').eq('published',true).order('published_at',{ascending:false}).limit(5);
 root.replaceChildren();
 if(error){const p=document.createElement('p');p.textContent='Le notizie non sono disponibili in questo momento.';root.append(p);console.warn('News Volla United',error)}
 else if(!data?.length){const p=document.createElement('p');p.textContent='Le nuove notizie della società saranno pubblicate qui.';root.append(p)}
 else for(const item of data){
  const card=document.createElement('a');card.className='vu-home-news-card';setArticleHref(card,item);
  const makePlaceholder=()=>{const image=document.createElement('div');image.className='vu-home-news-placeholder';image.textContent='VOLLA UNITED';return image};
  if(item.cover_url){
   const media=document.createElement('div');media.className='vu-home-news-media';
   const img=document.createElement('img');img.alt='Fotografia: '+item.title;img.loading='lazy';img.decoding='async';
   const isLead=root.childElementCount===0;
   const wide=isLead&&featuredCovers.get(item.slug);
   if(isLead)img.fetchPriority='high';
   const picture=wide?document.createElement('picture'):null;
   const source=wide?document.createElement('source'):null;
   if(source){source.media='(max-width: 600px), (min-width: 1024px)';source.srcset=wide;picture.append(source,img);}
   img.addEventListener('load',()=>{
    const fitted=Boolean(wide&&(img.currentSrc||img.src)===new URL(wide,document.baseURI).href);
    media.classList.toggle('is-fitted',fitted);
    media.querySelector('.vu-home-news-backdrop')?.remove();
    if(fitted)return;
    const backdrop=document.createElement('img');backdrop.className='vu-home-news-backdrop';backdrop.alt='';
    backdrop.setAttribute('aria-hidden','true');backdrop.decoding='async';backdrop.src=img.currentSrc||img.src;media.prepend(backdrop);
   });
   img.addEventListener('error',()=>{
    if(source?.isConnected&&(img.currentSrc||img.src)===new URL(wide,document.baseURI).href){source.remove();return;}
    media.replaceWith(makePlaceholder());
   });
   media.append(picture||img);card.append(media);img.src=item.cover_url;
  }else card.append(makePlaceholder());
  const copy=document.createElement('div');copy.className='vu-home-news-copy';
  const date=document.createElement('span');date.className='vu-home-news-date';date.textContent=new Date(item.published_at||item.created_at).toLocaleDateString('it-IT',{day:'2-digit',month:'long',year:'numeric'});
  const title=document.createElement('h3');title.textContent=item.title;
  const desc=document.createElement('p');desc.textContent=item.excerpt||item.content.slice(0,180);
  const more=document.createElement('span');more.className='vu-home-news-more';more.textContent='LEGGI LA NEWS →';
  const category=document.createElement('span');category.className='vu-home-news-date';category.textContent=item.category||'News';copy.append(category,date,title,desc,more);card.append(copy);root.append(card);
 }
}if(root&&root.children.length>1){
 const cards=[...root.children],control=document.createElement('div');let index=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 control.className='vpControls';control.innerHTML='<button aria-label="News precedente">←</button><span></span><button aria-label="News successiva">→</button><button></button>';
 root.after(control);root.setAttribute('aria-live','off');
 const [prev,next,pause]=control.querySelectorAll('button');
 function slide(n){index=(n+cards.length)%cards.length;cards.forEach((card,i)=>card.style.display=i===index?'grid':'none');control.querySelector('span').textContent=(index+1)+' / '+cards.length;pause.textContent=paused?'Riproduci':'Pausa'}
 prev.onclick=()=>{paused=true;slide(index-1)};next.onclick=()=>{paused=true;slide(index+1)};pause.onclick=()=>{paused=!paused;slide(index)};
 slide(0);setInterval(()=>{if(!paused&&!document.hidden&&!root.matches(':hover,:focus-within'))slide(index+1)},8000);
}
