const FRAMES=32,COLS=8,WIDTH=160,HEIGHT=300,STEP=360/FRAMES;
const mod=(n,d)=>(n%d+d)%d;
// Jersey-space coordinates: center, baseline clearance, projected width and print tilt.
const backPrint={
  10:[59,76,8,.09,.46],11:[59,71,11,.10,.7],12:[59,70,13,.09,.9],
  13:[62,70,17,.08,1],14:[68,71,22,.05,1],15:[75,71,26,.02,1],
  16:[80,71,28,0,1],17:[85,70,27,-.02,1],18:[89,70,25,-.04,1],
  19:[94,69,21,-.05,1],20:[97,69,17,-.07,1],21:[98,72,14,-.08,.88],
  22:[98,74,10,-.1,.64]
};
function printBack(ctx,surname,frame,x,y,w,h){
  const pos=backPrint[frame];
  if(!pos||!surname)return;
  const [u,v,width,tilt,opacity]=pos;
  ctx.save();
  ctx.translate(x+u*w/WIDTH,y+v*h/HEIGHT);
  ctx.rotate(tilt);
  ctx.globalAlpha=opacity;
  ctx.fillStyle='#fff9f0';
  ctx.strokeStyle='#160c0c99';
  ctx.lineWidth=Math.max(.35,w/WIDTH*.65);
  ctx.font='900 '+(Math.max(3,10.8*h/HEIGHT))+'px Arial, sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  const fit=w/WIDTH*width;
  ctx.strokeText(surname,0,0,fit);
  ctx.fillText(surname,0,0,fit);
  ctx.restore();
}
export async function setup(stage,portrait,base,headers,id,lastName){
  const surname=typeof lastName==='string'?lastName.trim().toLocaleUpperCase('it-IT').slice(0,40):'';
  const search=new URLSearchParams({select:'sprite_data',player_id:'eq.'+id});
  const response=await fetch(base+'vu_public_profile_intros?'+search,{headers,cache:'no-store',signal:AbortSignal.timeout(6000)});
  const [ref]=response.ok?await response.json():[];
  if(!ref||typeof ref.sprite_data!=='string'||ref.sprite_data.length>550000||!/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(ref.sprite_data))return;
  const atlas=new Image();
  atlas.src=ref.sprite_data;
  await atlas.decode();
  if(atlas.naturalWidth!==COLS*WIDTH||atlas.naturalHeight!==HEIGHT*FRAMES/COLS||!stage.isConnected)return;
  const pad=stage.parentElement;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return;
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;filter:drop-shadow(0 3px 6px #0007)';
  canvas.hidden=true;
  const caption=document.createElement('figcaption');
  caption.textContent='↔ Scorri o trascina per ruotare';
  pad.append(caption);
  stage.append(canvas);
  stage.classList.add('can-rotate');
  stage.style.touchAction='pan-y';
  stage.style.userSelect='none';
  stage.style.cursor='grab';
  portrait.draggable=false;
  stage.setAttribute('tabindex','0');
  stage.setAttribute('role','slider');
  stage.setAttribute('aria-label','Ruota il ritratto con le frecce. Premi Home per tornare davanti.');
  stage.setAttribute('aria-valuemin','0');
  stage.setAttribute('aria-valuemax','359');
  stage.setAttribute('aria-valuenow','0');
  let turn=0, finger=null, last=-1, raf=0;
  function paint(){
    raf=0;
    const requested=mod(Math.round(turn/STEP),FRAMES);
    const frame=requested===6?7:requested===30?31:requested;
    if(frame===last)return;
    last=frame;
    stage.setAttribute('aria-valuenow',String(Math.round(frame*STEP)));
    if(frame===0){
      canvas.hidden=true;
      portrait.style.removeProperty('opacity');
      return;
    }
    const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2);
    if(w<10||h<10)return;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.scale(dpr,dpr);
    // Keep both boots on the same baseline throughout the turn.
    const destH=Math.min(h*.92,w*portrait.naturalHeight/portrait.naturalWidth),destW=destH*WIDTH/HEIGHT;
    const x=(w-destW)/2,y=h*.92-destH;
    ctx.drawImage(atlas,frame%COLS*WIDTH,Math.floor(frame/COLS)*HEIGHT,WIDTH,HEIGHT,x,y,destW,destH);
    printBack(ctx,surname,frame,x,y,destW,destH);
    canvas.hidden=false;
    portrait.style.opacity='0';
  }
  function queue(){if(!raf)raf=requestAnimationFrame(paint);}
  const recent=new ResizeObserver(()=>{last=-1;queue();});
  recent.observe(stage);
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;
    finger={id:e.pointerId,x:e.clientX,y:e.clientY,turn,started:false};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!finger||finger.id!==e.pointerId)return;
    const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
    if(!finger.started){
      if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;
      finger.started=true;
      stage.style.cursor='grabbing';
    }
    turn=finger.turn-dx*(360/Math.max(150,stage.clientWidth));
    queue();
  });
  function release(e){
    if(finger?.id!==e.pointerId)return;
    finger=null;stage.style.cursor='grab';
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,release);
  stage.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowUp')turn+=STEP;
    else if(e.key==='ArrowLeft'||e.key==='ArrowDown')turn-=STEP;
    else if(e.key==='Home')turn=0;
    else if(e.key==='End')turn=180;
    else return;
    e.preventDefault();queue();
  });
}
