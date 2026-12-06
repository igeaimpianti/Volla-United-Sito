const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
export function motionAllowed() { return !document.hidden && !motion.matches; }

export async function prepare(base,headers,playerId) {
  if (!motionAllowed()) return null;
  const params = new URLSearchParams({select:'sprite_data',player_id:'eq.'+playerId});
  const response = await fetch(base+'vu_public_profile_intros?'+params,{headers,cache:'no-store',signal:AbortSignal.timeout(2000)});
  const [intro] = response.ok ? await response.json() : [];
  if (!intro || !/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(intro.sprite_data)) return null;
  const sheet = new Image();
  sheet.src = intro.sprite_data;
  await sheet.decode();
  if (sheet.naturalWidth < 900 || sheet.naturalHeight < 450) return null;
  return sheet;
}
const duration=2730;
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));
function draw(ctx,source,box,cx,sole,height,wide=1,opacity=1){
  const [x,y,w,h]=box;
  const ww=height*w/h*wide;
  ctx.globalAlpha=opacity;
  ctx.drawImage(source,x,y,w,h,cx-ww/2,sole-height,ww,height);
  ctx.globalAlpha=1;
}
export function play(stage,portrait,sheet){
  if (!motionAllowed() || !portrait.complete || !sheet.complete) return;
  const {width:w,height:h}=stage.getBoundingClientRect();
  if(w<80||h<160)return;
  const dpr=Math.min(window.devicePixelRatio || 1,2);
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
  canvas.setAttribute('aria-hidden','true');
  canvas.className='vu-player-entry';
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.scale(dpr,dpr);
  const first=performance.now();
  let active=true, requestId;
  stage.append(canvas);
  portrait.style.opacity='0';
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
  window.addEventListener('resize',stop);
  document.addEventListener('visibilitychange',stop);
  window.addEventListener('pagehide',stop);
  motion.addEventListener?.('change',stop);
  const sprites = spriteFrames(sheet);
  const frontFrame=[0,0,portrait.naturalWidth,portrait.naturalHeight];
  const finalHeight=Math.min(h*.92,w*portrait.naturalHeight/portrait.naturalWidth);
  const finalSole=h*.92;
  function drawFrame(now){
    if (!active) return;
    if (now-first>=duration || !motionAllowed()) return stop();
    const t=Math.max(0,now-first)/duration;
    ctx.clearRect(0,0,w,h);
    if(t<.62){
      const walk=t/.62;
      const frame=Math.floor(walk*4.8)%2;
      const shift=ease(walk);
      const bob=Math.sin(walk*Math.PI*4.8)*h*.013;
      draw(ctx,sheet,sprites[frame],lerp(w*.28,w*.5,shift),lerp(h*.965,finalSole,shift)+bob,finalHeight*lerp(1.02,1,shift),1,clamp(walk*8+.22));
    }else if(t<.73){
      const turn=ease((t-.62)/.11);
      draw(ctx,sheet,sprites[0],w/2,finalSole,finalHeight,lerp(1,.62,turn),1-turn);
      draw(ctx,sheet,sprites[2],w/2,finalSole,finalHeight,lerp(.72,1,turn),turn);
    }else if(t<.88){
      const turn=ease((t-.73)/.15);
      draw(ctx,sheet,sprites[2],w/2,finalSole,finalHeight,lerp(1,.72,turn),1-turn);
      draw(ctx,portrait,frontFrame,w/2,finalSole,finalHeight,lerp(.71,1,turn),turn);
    }else{
      draw(ctx,portrait,frontFrame,w/2,finalSole,finalHeight);
    }
    requestId=requestAnimationFrame(paint);
  }
  function paint(now){
    try { drawFrame(now); } catch { stop(); }
  }
  paint(first);
}
function spriteFrames(sheet) {
  const w=Math.floor(sheet.naturalWidth/3),h=sheet.naturalHeight;
  return [0,1,2].map(n=>[n*w,0,w,h]);
}
