const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
export function motionAllowed() { return !document.hidden && !motion.matches; }

async function decodeAtlas(src) {
  if(typeof src!=='string'||!/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(src))return null;
  const image=new Image();
  image.src=src;
  await image.decode();
  return image.naturalWidth>=550&&image.naturalHeight>=700?image:null;
}
export async function prepare(base,headers,playerId) {
  if(!motionAllowed())return null;
  const args=new URLSearchParams({select:'walk_data,turn_data',player_id:'eq.'+playerId});
  const response=await fetch(base+'vu_public_profile_intros?'+args,{headers,cache:'no-store',signal:AbortSignal.timeout(2400)});
  const [intro]=response.ok?await response.json():[];
  if(!intro)return null;
  const [walk,turn]=await Promise.all([decodeAtlas(intro.walk_data),decodeAtlas(intro.turn_data)]);
  return walk&&turn?{walk,turn}:null;
}

const clamp=n=>Math.max(0,Math.min(1,n));
const ease=n=>n*n*(3-2*n);
const lerp=(a,b,t)=>a+(b-a)*t;
const timing={walk:1550,settle:1760,turn:2730,finish:3180};
function cells(image) {
  const cw=Math.floor(image.naturalWidth/3),ch=Math.floor(image.naturalHeight/2);
  return [0,1,2,3,4,5].map(i=>[i%3*cw,Math.floor(i/3)*ch,cw,ch]);
}
function sprite(ctx,pose,cx,sole,height,alpha=1,widthFactor=1){
  if(alpha<.001)return;
  const [x,y,w,h]=pose.box;
  const width=height*w/h*widthFactor;
  ctx.globalAlpha=alpha;
  ctx.drawImage(pose.image,x,y,w,h,cx-width/2,sole-height,width,height);
}
function blend(ctx,from,to,amount,cx,sole,height,opacity=1){
  // Keep the walk clean: use a short blend only between closely matched rear poses.
  const t=ease(clamp((amount-.34)/.32));
  ctx.globalCompositeOperation='source-over';
  sprite(ctx,from,cx,sole,height,(1-t)*opacity);
  if(t>0){
    ctx.globalCompositeOperation='lighter';
    sprite(ctx,to,cx,sole,height,t*opacity);
  }
  ctx.globalCompositeOperation='source-over';
  ctx.globalAlpha=1;
}
const turnWidths=[1,.94,.78,.88,.97,1];
function pivot(ctx,turn,position,cx,sole,height) {
  const pos=clamp(position/5)*5;
  const i=Math.min(4,Math.floor(pos)),mix=pos-i;
  const chosen=mix<.5?i:i+1;
  const width=lerp(turnWidths[i],turnWidths[i+1],mix)/turnWidths[chosen];
  const blur=Math.max(0,1-Math.abs(mix-.5)/.14)*.72;
  // Never superimpose a front and rear face during the turn.
  if(blur && 'filter' in ctx)ctx.filter='blur('+blur.toFixed(2)+'px)';
  sprite(ctx,turn[chosen],cx,sole,height,1,Math.max(.88,Math.min(1.12,width)));
  if('filter' in ctx)ctx.filter='none';
}
export function play(stage,portrait,atlases){
  if(!motionAllowed()||!portrait.complete||!atlases?.walk?.complete||!atlases?.turn?.complete)return;
  const {width:w,height:h}=stage.getBoundingClientRect();
  if(w<80||h<160)return;
  const dpr=Math.min(window.devicePixelRatio||1,2),canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
  canvas.setAttribute('aria-hidden','true');
  canvas.className='vu-player-entry';
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.scale(dpr,dpr);
  const walk=cells(atlases.walk).map(box=>({image:atlases.walk,box}));
  const turn=cells(atlases.turn).map(box=>({image:atlases.turn,box}));
  const front={image:portrait,box:[0,0,portrait.naturalWidth,portrait.naturalHeight]};
  const height=Math.min(h*.92,w*portrait.naturalHeight/portrait.naturalWidth),sole=h*.92;
  let active=true,requestId,start=performance.now();
  function stop(){
    if(!active)return;
    active=false;
    cancelAnimationFrame(requestId);
    canvas.remove();
    portrait.style.removeProperty('opacity');
    window.removeEventListener('resize',stop);
    document.removeEventListener('visibilitychange',stop);
    window.removeEventListener('pagehide',stop);
    motion.removeEventListener?.('change',stop);
  }
  stage.append(canvas);
  portrait.style.opacity='0';
  window.addEventListener('resize',stop);
  document.addEventListener('visibilitychange',stop);
  window.addEventListener('pagehide',stop);
  motion.addEventListener?.('change',stop);
  function paint(now){
    try{
      const elapsed=Math.max(0,now-start);
      if(!active||elapsed>=timing.finish||!motionAllowed())return stop();
      ctx.clearRect(0,0,w,h);
      if(elapsed<timing.walk){
        const t=elapsed/timing.walk;
        const pos=t*5;
        const index=Math.min(4,Math.floor(pos));
        const bob=Math.sin(t*Math.PI*4)*h*.008*(1-t)*Math.min(1,t*5);
        const travel=ease(t);
        blend(ctx,walk[index],walk[index+1],pos-index,lerp(w*.28,w*.5,travel),lerp(h*.965,sole,travel)+bob,height*lerp(1.025,1,travel),clamp(.24+t*8));
      }else if(elapsed<timing.settle){
        blend(ctx,walk[5],turn[0],ease((elapsed-timing.walk)/(timing.settle-timing.walk)),w/2,sole,height);
      }else if(elapsed<timing.turn){
        const t=(elapsed-timing.settle)/(timing.turn-timing.settle);
        pivot(ctx,turn,ease(t)*5,w/2,sole,height);
      }else{
        blend(ctx,turn[5],front,ease(clamp((elapsed-timing.turn)/165)),w/2,sole,height);
      }
      requestId=requestAnimationFrame(paint);
    }catch{stop();}
  }
  paint(start);
}
