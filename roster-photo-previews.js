(()=>{
/* Site thumbnails are cropped assets; original app photos are never fetched here. */
const previewCss=document.createElement('style');previewCss.textContent=`
table[data-vu-roster] td.vu-player-with-preview,#rosa td.vu-player-with-preview,#rosa-juniores td.vu-player-with-preview,#match-panel td.vu-player-with-preview{position:relative;min-height:44px;padding-inline-start:54px!important;align-content:center}
.vu-roster-preview{display:block;position:absolute;inset-inline-start:0;top:50%;transform:translateY(-50%);width:44px;height:44px;object-fit:cover;border-radius:10px;background:#1a171b;box-shadow:0 0 0 1px #1a171b1f}
.vu-roster-preview.is-club-placeholder{object-fit:contain;box-sizing:border-box;padding:7px;background:#1a171b}
@media(min-width:651px){td.vu-player-with-preview{min-height:48px}table[data-vu-roster] td.vu-player-with-preview,#rosa td.vu-player-with-preview,#rosa-juniores td.vu-player-with-preview,#match-panel td.vu-player-with-preview{min-height:48px;padding-inline-start:60px!important}.vu-roster-preview{width:48px;height:48px}}
`;document.head.append(previewCss);
const endpoint='https://ceitsxrbpabphfplahve.supabase.co/rest/v1/rpc/vu_public_roster_previews';
const publicKey="sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b";
const fallbackByPath={"/categorie/2020.html":{"AMATOSGARIGLIAVINCENZO":"d2a29d65-255d-4cb4-b870-507dd2f757e1","BARONEMATHIAS":"0c95f959-8eed-4b89-8958-0e95b1b65879","CAPUOZZOCARLO":"6874f40c-6f1d-4d21-ac97-e293ae08b247","DISOMMAMICHELE":"ffb02437-32e1-42f7-9673-b38d2b3ad1df","FRANZONIFRANCESCO":"78b70df1-0497-46ec-908e-e5242f1f8af2","NAPOLITANOMASSIMO":"4ee9c0d0-20ec-439f-9d3b-2275069654c8","PETRILLOLEONARDO":"4df43789-b830-421e-920f-8bddce3ed78a","BORRELLIBIAGIO":"458c645a-35f3-4eb7-b6a8-5cf0ccfffe1a","BORRELLICHRISTIAN":"7ef7bd8c-5371-4fe3-b912-1416b718b18c","CAMPORADANIELEJESUS":"d06daf1b-9b28-4718-a3ac-f7eb4c2f60eb","PALUMBOCHRISTIAN":"41b1afa1-cd4d-4b7f-88b6-6c68bf54e490","AMATRUDANICOLO":"cea87e26-4264-4743-872d-a5ad91284fca","ESPOSITOIMPROTASALVATORE":"fbf22a4d-cb85-4ecc-92ee-e1b409bee5bb","RUSSOFRANCESCO":"ef4e7d7c-c9f2-4354-8a72-b645ecfe60a8"},"/categorie/2021-22.html":{"DESIMONECHRISTIAN":"4ad0cb0e-3b2c-49c5-bc9a-6e83ccc550d7","DIVAIOGIUSEPPE":"580bba2b-98a7-4883-91d2-1194b210c53e","IGEAANDREA":"0ab407ec-f4e3-4e87-a799-89e506c102f4","ONORIANTONIO":"aaa11caa-789c-4acc-a898-9fc0c3da47ee","VACCAMAIELLOGIUSEPPE":"f200e701-6307-42f4-a2ba-f204529c7b7e","BIANCHIFRANCESCOPAOLO":"8089d4fe-f484-47fd-b178-eceaff7af6b1","FIORETTODIEGO":"d342a98f-756f-41fc-a785-7262fb137efb","GIORDANODIEGO":"b8793907-880b-4ebe-bc47-141491c5188d","PEREZMATTIA":"b9b59072-5e1a-498c-899b-8226072d18a8","TARANTINOFRANCESCOPIO":"0b9c444a-03f2-408d-8b10-7365099da24c","DEMARTINOMATTIA":"83f51d55-4e5e-490d-96be-f63e4532e060","GALLOGABRIELE":"aac992f0-5bc9-4dfe-8cb9-d5fb8d699d03","SORRENTINOGIUSEPPE":"a097359e-96bb-45d1-bf2f-16c270bf4c81"},"/categorie/2010-regionali.html":{"BOTTIGLIERIMATTEO":"e4b0ee95-b59f-45d1-9ea4-4cb6ed05981e","CASABURRIPAOLO":"0100d94c-6a5a-4ce6-b1e6-089930760a0d","GUERRIEROGIOELE":"b8b43c81-b254-4d69-8cd0-a33b3c8959c1","LAGANAFABRIZIO":"59de4462-f5d2-49fe-96ad-42a2a53b2d46","PERNAGIOVANNI":"803a6607-2199-4e14-b5c7-87d7b3b0b905","REALUIGI":"4f619cee-cf0b-48ca-8217-95e204941d44","VITALEGABRIEL":"fa49f216-d556-469e-a62b-f8244343de39","FERRARIADOLFO":"6e27d2ac-09bf-4ec3-b316-59fe3a3fe9e4","GIFUNISALVATORE":"57442905-626a-4c16-a002-a61c5d45ea4c","PORROEMANUELE":"d89e2131-a339-4311-baad-034de47da372","RUGGIEROMARCO":"75665609-2280-4f37-84c6-eed763454448","SENZIOALESSIO":"95a9e4f6-2d3c-403f-b13d-946b95d24e12","SIANONICOLA":"ebb6d295-05aa-40e8-971b-ec33d4c76f06","CASILLOMANUEL":"9870ae12-327e-4269-9908-5ddffb05fa8f","FEBBRAROMATTEO":"059297dd-588d-47ed-b36a-9c682843611a","GABELLAANTONIO":"68c0739d-d365-4adc-bfa1-a88ea76daec2","NOCERINOCIRO":"dec0ecb5-837b-4797-a611-dd2dbabad83e"},"/categorie/2015-nera.html":{"SCAVONEEMILIO":"22a3cf31-11ec-4234-b5c9-38cd7aeb4998","COZZOLINOVINCENZO":"0914e80f-224f-4b5a-b8d5-61bb143f686f","MILANOANTONIO":"1c79454b-e673-4f1c-a6f7-44e7038ca65e","SANNINOMATTIA":"654cf9ad-2499-409f-8511-a72960e51856","CASTALDOFRANCESCO":"2354fa83-37dd-433e-82a0-f52accbda903","GALLOGIORGIO":"451f15d1-36ad-42ef-9f01-dc0fad71222f","CANTEANGELO":"26f2f9f3-6919-49ea-9bdc-c4aa831dbb5e","MEROLADANIELE":"3fcdd83c-7927-4e5d-b6ad-478d8f4fb4cd"},"/juniores.html":{"BUCCINOMARCOVINCENZO":"2d49abaf-e243-4bba-80e7-40582ded4e21","DEROSASILVESTRO":"fd1e2089-5cec-4d93-994f-0ade6ea1db48","DICOSTANZOFRANCESCO":"5a62e08a-0760-4084-a838-47aebad4f9e5","LEOPOLDOMARCO":"a96fbf94-1ce6-431e-8f74-0753820aa132","LIQUORISALVATORE":"2703d3b5-2df7-4584-b209-5e7e3b747d80","MAGLIONECHRISTIAN":"70201589-a97d-4751-bce2-039af405cb4e","SALZANOANTONIO":"530f2eb6-1459-4f00-8a84-2003c7dd2da9","BUSSOLACIRO":"8a973313-dd03-49bf-a29e-a531dfd3b6b2","DIFRANCOCHRISTIAN":"8f33bb3d-1b69-4878-bac4-ff92efe03872","ESPOSITOENRICO":"f3477adb-44ee-4964-b5a1-dbebb2fee704","NAPPOGIOVANNI":"8a3d6b64-9eb2-4d34-b2e0-a17142ec2fe5","SOLOMBRINOGABRIEL":"311ee787-a883-4524-afa2-ddd74e872875","TARANTOCIRO":"6a9d77cb-12e9-4db5-9dc7-0117a25c612d","DEFILIPPISFRANCESCO":"8259d77f-b370-4187-a184-670e4c3b8767","GENOVESEGIUSEPPE":"b6a04b1e-e22b-4282-8cdd-f30056dbe469","LAURIAFABIO":"5a479623-e222-4780-abf1-6dc12e444e5c","MELEMARCO":"c546c8c9-176d-4bb4-93e2-2771fda996fb","VARANOMARCO":"a241762c-ddcd-4078-8332-557725a8cc07"}};
const rosterScope='table[data-vu-roster] tbody tr,#rosa tbody tr,#rosa-juniores tbody tr,#match-panel tbody tr';
const placeholder='/assets/logo.webp';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const normName=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const getRows=()=>{
  const roster=fallbackByPath[location.pathname]?.constructor===Object ? fallbackByPath[location.pathname]:null;
  return [...document.querySelectorAll(rosterScope)].flatMap(row=>{
    const cells=[...row.cells];if(cells.length<2)return [];
    const live=row.closest('table[data-vu-roster]');
    if(live){
      const cell=row.querySelector('.vu-live-name'),link=cell?.querySelector('a[href]');
      if(!cell)return [];
      const id=row.dataset.vuPlayerId|| (link&&new URL(link.href).searchParams.get('player')) || '';
      return uuid.test(id)?[[id,cell]]:[['',cell]];
    }
    const numbered=cells.length===5&&/^\d+$/.test(cells[0].textContent.trim());
    const cell=cells[numbered?1:0],link=cell.querySelector('a[href]');
    if(link){const u=new URL(link.href),id=u.searchParams.get('player');
      if(u.origin==='https://app.vollaunitedacademy.com'&&id&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return [[id,cell]];
    }
    if(!roster)return [];
    const last=normName(cell.textContent.trim().replace(/(?:19|20)\d{2}$/,''));
    const first=normName(cells[numbered?2:1]?.textContent);
    const name=location.pathname==='/juniores.html'||last.endsWith(first)?last:last+first;
    const id=Object.hasOwn(roster,name)?roster[name]:null;
    return id?[[id,cell]]:[];
  });
};
function renderPreview(cell,src){
  if(!cell.isConnected)return;
  let img=cell.querySelector('.vu-roster-preview');
  if(!img){
    img=document.createElement('img');img.className='vu-roster-preview';
    img.alt='';img.width=44;img.height=44;img.loading='lazy';img.decoding='async';
    img.addEventListener('error',()=>{
      if(img.getAttribute('src')===placeholder)return;
      img.classList.add('is-club-placeholder');img.src=placeholder;
    });
    const link=cell.querySelector('a[data-vu-public-profile]');(link||cell).prepend(img);
  }
  img.classList.toggle('is-club-placeholder',!src);
  const target=src||placeholder;
  if(img.getAttribute('src')!==target)img.src=target;
  cell.classList.add('vu-player-with-preview');
}
let previous=[], loadingPreviews=false, queued=false;
async function syncPreviews(force=false){
  if(document.hidden)return;
  if(loadingPreviews){queued=true;return;}
  const rows=getRows();
  if(!rows.length||(!force&&rows.length===previous.length&&rows.every(([id,cell],i)=>id===previous[i][0]&&cell===previous[i][1])))return;
  previous=rows;loadingPreviews=true;
  for(const [,cell] of rows){
    if(!cell.querySelector('.vu-roster-preview'))renderPreview(cell,'');
  }
  const ids=[...new Set(rows.map(([id])=>id).filter(Boolean))], batches=[];
  for(let i=0;i<ids.length;i+=40)batches.push(ids.slice(i,i+40));
  try{
    const chunks=await Promise.all(batches.map(async group=>{
      const response=await fetch(endpoint,{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(8000),body:JSON.stringify({p_ids:group})});
      if(!response.ok)throw Error('Roster preview request failed');
      return response.json();
    }));
    const photos=new Map(chunks.flat().filter(x=>typeof x.preview==='string'&&/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(x.preview)).map(x=>[x.player_id,x.preview]));
    for(const [id,cell] of rows)renderPreview(cell,photos.get(id));
  }catch{previous=[];}finally{
    loadingPreviews=false;
    if(queued){queued=false;queueMicrotask(()=>syncPreviews());}
  }
}
syncPreviews();new MutationObserver(()=>syncPreviews()).observe(document.body,{childList:true,subtree:true});
document.addEventListener('visibilitychange',()=>syncPreviews(true));setInterval(()=>syncPreviews(true),30000);
})();
