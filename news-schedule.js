// Scheduling uses the existing published_at field, checked against server time by RLS.
// The administrator enters a civil time in Europe/Rome, regardless of device timezone.
const formatter=new Intl.DateTimeFormat('sv-SE',{
 timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit',
 hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
export function romeInput(value){
 const d=new Date(value);
 if(!Number.isFinite(d.getTime()))return '';
 const p=Object.fromEntries(formatter.formatToParts(d).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
}
export function fromRomeInput(value){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Scegli data e ora di pubblicazione.');
 const [y,m,d,h,mi]=value.match(/\d+/g).map(Number);
 if(y<2026||y>2100)throw Error('Scegli una data valida.');
 const anchor=Date.UTC(y,m-1,d,h,mi);
 // In Rome since 2026 the offsets are CET (+1) and CEST (+2).
 // Validate the round-trip: nonexistent spring-forward times are rejected.
 const matches=[2,1].map(offset=>new Date(anchor-offset*3600000)).filter(x=>romeInput(x)===value);
 if(!matches.length)throw Error('Questo orario non esiste in Italia per il cambio dell’ora. Scegline un altro.');
 if(matches.length>1)throw Error('Orario ambiguo per il cambio dell’ora. Scegli un orario prima delle 02:00 o dalle 03:00.');
 return matches[0].toISOString();
}
export const publicationState=(item,now=Date.now())=>!item?.published?'draft':Date.parse(item.published_at)>now?'scheduled':'published';
export function publicationFor(mode,original,time,now=Date.now()){
 if(mode==='draft')return {published:false,published_at:null};
 if(mode==='now')return {published:true,published_at:publicationState(original,now)==='published'&&original?.published_at?original.published_at:new Date(now).toISOString()};
 if(mode!=='scheduled')throw Error('Scegli come pubblicare.');
 if(publicationState(original,now)==='published')throw Error('Questo articolo è già online. Per una pubblicazione futura crea un nuovo articolo.');
 const when=fromRomeInput(time);
 if(Date.parse(when)<=now)throw Error('La pubblicazione programmata deve essere futura.');
 return {published:true,published_at:when};
}
export function formatRome(value){
 const date=new Date(value);
 if(!Number.isFinite(date.getTime()))return '';
 return new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);
}

// A freshly released article is available from the database before its
// SEO/static share page is rebuilt. Never require that build to read it.
export function setArticleHref(anchor,item,now=Date.now()){
 const slug=encodeURIComponent(item.slug||item.id);
 const canonical='/notizie/'+slug+'.html';
 const elapsed=now-Date.parse(item.published_at);
 if(Number.isFinite(elapsed)&&elapsed>=0&&elapsed<86400000){
  anchor.href='/news.html?articolo='+slug;
  fetch(canonical,{method:'HEAD',cache:'no-cache'}).then(r=>{if(r.ok)anchor.href=canonical}).catch(()=>{});
 }else anchor.href=canonical;
}
