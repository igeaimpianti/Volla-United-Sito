(()=>{
/* Site thumbnails are cropped assets; original app photos are never fetched here. */
const previewCss=document.createElement('style');previewCss.textContent=`
#rosa td.vu-player-with-preview,#rosa-juniores td.vu-player-with-preview,#match-panel td.vu-player-with-preview{position:relative;min-height:44px;padding-inline-start:54px!important;align-content:center}
.vu-roster-preview{display:block;position:absolute;inset-inline-start:0;top:50%;transform:translateY(-50%);width:44px;height:44px;object-fit:cover;border-radius:10px;background:#1a171b;box-shadow:0 0 0 1px #1a171b1f}
@media(min-width:651px){td.vu-player-with-preview{min-height:48px}#rosa td.vu-player-with-preview,#rosa-juniores td.vu-player-with-preview,#match-panel td.vu-player-with-preview{min-height:48px;padding-inline-start:60px!important}.vu-roster-preview{width:48px;height:48px}}
`;document.head.append(previewCss);
const endpoint='https://ceitsxrbpabphfplahve.supabase.co/rest/v1/rpc/vu_public_roster_previews';
const publicKey="sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b";
const getRows=()=>[...document.querySelectorAll('#rosa tbody td:first-child a[href],#rosa-juniores tbody td:first-child a[href],#match-panel tbody td:first-child a[href]')].flatMap(a=>{
  const u=new URL(a.href),id=u.searchParams.get('player');
  return u.origin==='https://app.vollaunitedacademy.com'&&id&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)?[[id,a.closest('td')]]:[];
});
let previous=[], loadingPreviews=false;
async function syncPreviews(force=false){
  if(loadingPreviews||document.hidden)return;
  const rows=getRows();
  if(!rows.length||(!force&&rows.length===previous.length&&rows.every(([id,cell],i)=>id===previous[i][0]&&cell===previous[i][1])))return;
  previous=rows;loadingPreviews=true;
  const ids=[...new Set(rows.map(([id])=>id))], batches=[];
  for(let i=0;i<ids.length;i+=40)batches.push(ids.slice(i,i+40));
  try{
    const chunks=await Promise.all(batches.map(async group=>{
      const response=await fetch(endpoint,{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(8000),body:JSON.stringify({p_ids:group})});
      if(!response.ok)throw Error('Roster preview request failed');
      return response.json();
    }));
    const photos=new Map(chunks.flat().filter(x=>typeof x.preview==='string'&&/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(x.preview)).map(x=>[x.player_id,x.preview]));
    for(const [id,cell] of rows){
      if(!cell.isConnected)continue;
      let img=cell.querySelector('.vu-roster-preview');const src=photos.get(id);
      if(!src){img?.remove();cell.classList.remove('vu-player-with-preview');continue;}
      if(!img){img=document.createElement('img');img.className='vu-roster-preview';img.alt='';img.width=44;img.height=44;img.loading='lazy';img.decoding='async';img.addEventListener('error',()=>{img.remove();cell.classList.remove('vu-player-with-preview')});cell.prepend(img);}
      if(img.getAttribute('src')!==src)img.src=src;
      cell.classList.add('vu-player-with-preview');
    }
  }catch{previous=[];}finally{loadingPreviews=false;}
}
syncPreviews();new MutationObserver(()=>syncPreviews()).observe(document.body,{childList:true,subtree:true});
document.addEventListener('visibilitychange',()=>syncPreviews(true));setInterval(()=>syncPreviews(true),30000);
})();
