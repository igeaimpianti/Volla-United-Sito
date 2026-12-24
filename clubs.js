(()=>{
 const rail=document.getElementById('teams-grid'),filters=document.querySelectorAll('#clubsTabs button'),search=document.getElementById('clubSearch');
 const cards=[...rail.querySelectorAll('.team-card')],out=document.querySelector('.slideNav output'),[prev,next]=document.querySelectorAll('.slideNav button');
 let type='all',visible=cards;
 function update(){
  const edge=rail.getBoundingClientRect().left;
  let index=visible.findIndex(c=>c.getBoundingClientRect().left>=edge-3);
  if(index<0)index=Math.max(0,visible.length-1);
  prev.disabled=rail.scrollLeft<2;next.disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2;
  const text=visible.length?(next.disabled?visible.length:index+1)+' / '+visible.length:'Nessuna squadra';
  if(out.textContent!==text)out.textContent=text;
 }
 function filter(){
  const q=search.value.trim().toUpperCase();
  visible=cards.filter(c=>{c.hidden=(type!=='all'&&type!==c.dataset.teamType)||!c.dataset.teamName.includes(q);return !c.hidden});
  rail.scrollLeft=0;update()
 }
 filters.forEach(b=>b.onclick=()=>{type=b.dataset.filter;filters.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));filter()});
 search.oninput=filter;
 function move(dir){rail.scrollBy({left:dir*((visible[0]?.offsetWidth||0)+16),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
 prev.onclick=()=>move(-1);next.onclick=()=>move(1);
 rail.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);filter();
})();
