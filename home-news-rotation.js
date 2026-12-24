// Home news: one carousel, one timeout. Every swipe restarts a full five seconds.
export function mountNewsCarousel(root, {interval=5000}={}){
 const cards=[...root.querySelectorAll('.vu-home-news-card')];
 if(cards.length<2)return;
 let index=0,timer=0,gesture=null,suppressClick=false;
 root.setAttribute('aria-live','off');
 root.style.touchAction='pan-y pinch-zoom';
 const stop=()=>{clearTimeout(timer);timer=0};
 const keyboardFocused=()=>root.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
 function schedule(){
  stop();
  if(!document.hidden&&!gesture&&!keyboardFocused())timer=setTimeout(()=>slide(index+1),interval);
 }
 function slide(n,{focus=false}={}){
  index=(n+cards.length)%cards.length;
  cards.forEach((card,i)=>{
   const active=i===index;
   card.style.display=active?'grid':'none';card.setAttribute('aria-hidden',String(!active));
   if(active)card.removeAttribute('tabindex');else card.tabIndex=-1;
  });
  if(focus)cards[index].focus({preventScroll:true});
  schedule();
 }
 root.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'||!e.isPrimary||e.button!==0)return;
  suppressClick=false;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY};stop();
 },{passive:true});
 window.addEventListener('pointerup',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;
  if(Math.abs(dx)>=42&&Math.abs(dx)>Math.abs(dy)*1.35){
   suppressClick=true;
   // This pointer sequence was a swipe, not a tap on the news article.
   if(e.cancelable)e.preventDefault();
   slide(index+(dx<0?1:-1));
  }else schedule();
 });
 window.addEventListener('pointercancel',e=>{if(gesture?.id===e.pointerId){gesture=null;schedule()}});
 root.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation()}},true);
 root.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')suppressClick=false},{passive:true});
 root.addEventListener('keydown',e=>{
  suppressClick=false;
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();slide(index+(e.key==='ArrowRight'?1:-1),{focus:true});
 });
 root.addEventListener('focusin',()=>{if(keyboardFocused())stop()});
 root.addEventListener('focusout',()=>setTimeout(schedule,0));
 document.addEventListener('visibilitychange',()=>{gesture=null;schedule()});
 slide(0);
}
