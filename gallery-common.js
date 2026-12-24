import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const url='https://ceitsxrbpabphfplahve.supabase.co',key='sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b';
export const database=admin=>createClient(url,key,admin?{}:{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
export const $=id=>document.getElementById(id);
export function node(tag,cls='',txt=''){const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e}
export function eventDate(s){if(!s)return '';return new Date(s+'T12:00Z').toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Rome'})}
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'}).format(new Date());
export function photoImage(db,path,alt='Fotografia Volla United',eager=false){
 const img=node('img','vg-fallback');img.alt=alt;img.src='/assets/logo.webp';img.decoding='async';let attempts=0,loading=false;
 if(!path)return img;
 async function sign(){
  if(loading||attempts>=2||!img.isConnected)return;
  loading=true;attempts++;
  try{const {data,error}=await db.storage.from('volla-gallery').createSignedUrl(path,180);if(error||!data?.signedUrl)throw Error('Foto non disponibile');
   if(!img.isConnected)return;
   img.onerror=()=>{img.onerror=null;img.classList.add('vg-fallback');img.src='/assets/logo.webp';if(attempts<2)void sign()};
   img.classList.remove('vg-fallback');img.src=data.signedUrl;
  }catch{img.classList.add('vg-fallback');img.alt='Foto non disponibile';}
  finally{loading=false}
 }
 if(eager||typeof IntersectionObserver!=='function')setTimeout(sign,0);
 else{const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void sign()}},{rootMargin:'180px'});observer.observe(img);}
 return img;
}
export async function allRows(makeQuery,chunk=100){
 const list=[];for(let start=0;;start+=chunk){const {data,error}=await makeQuery().range(start,start+chunk-1);if(error)throw error;list.push(...(data||[]));if(!data||data.length<chunk)return list;}
}
export async function optimizePhoto(file){
 if(!file?.type?.startsWith('image/')||file.size>25*1024*1024)throw Error('Seleziona un’immagine fino a 25 MB.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Formato non leggibile. Prova JPG, PNG o WebP.'));img.src=url});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('Immagine non valida');
  const scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  let result;for(const quality of [.86,.78,.70,.60]){result=await new Promise(r=>canvas.toBlob(r,'image/jpeg',quality));if(result&&result.size<=700000)break;}
  if(!result||result.type!=='image/jpeg'||result.size>2097152)throw Error('Foto troppo grande dopo l’ottimizzazione');
  canvas.width=canvas.height=1;return result;
 }finally{URL.revokeObjectURL(url)}
}
