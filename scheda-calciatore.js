(async () => {
  const summaries = new Map([
    ['ed8334b2-7afe-4603-80fd-1e9a75b1cc52', { appearances:15, selections:17 }],
    ['04adc66c-767c-46c0-a865-c6509543a046', { appearances:14, selections:14, goals:1 }]
  ]);
  const slug = location.pathname.replace(/\/index\.html$/i,'').replace(/^\/+|\/+$/g,'');
  const legacyId = slug === 'scheda.html' ? new URLSearchParams(location.search).get('player') : null;
  const byId = key => document.getElementById(key);
  const unavailable = () => { byId('status').textContent = 'Scheda momentaneamente non disponibile.'; };
  const lowerSlug = /^[a-z0-9]+-[a-z0-9-]+$/;
  if (!lowerSlug.test(slug) && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(legacyId || '')) return unavailable();
  let id;
  const base = 'https://ceitsxrbpabphfplahve.supabase.co/rest/v1/';
  const headers = {apikey:'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b'};
  try {
    const filter = legacyId ? {player_id:'eq.'+legacyId} : {profile_slug:'eq.'+slug};
    const params = new URLSearchParams({select:'player_id,profile_slug,roster_slug,first_name,last_name,jersey_number,role_code,birth_year',...filter});
    const response = await fetch(base+'vu_public_player_profiles?'+params,{headers,cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!response.ok) return unavailable();
    const [player] = await response.json();
    if (!player || !lowerSlug.test(player.profile_slug) || !/^[a-z0-9-]+$/.test(player.roster_slug)) return unavailable();
    if (legacyId) {
      location.replace('/'+player.profile_slug+'/'+location.hash);
      return;
    }
    id = player.player_id;
    const summary = summaries.get(id) || {};
    const group = player.roster_slug;
    const label = group === '2021-22' ? '2021/22' : group.replace(/-/g,' ');
    const seasonAge = Number(group.slice(0,4));
    byId('category').textContent = seasonAge >= 2010 && seasonAge <= 2020 ? 'Under '+(2027-seasonAge)+' · '+label : label;
    const back = byId('back-roster');
    back.href = (group === 'juniores' || group === 'prima-squadra' ? '/'+group+'.html' : '/categorie/'+group+'.html') + '#rosa';
    back.textContent = '← Torna alla rosa ' + label;
    byId('stats-date').hidden = !summaries.has(id);
    document.title = player.first_name+' '+player.last_name+' | Volla United Academy';
    byId('first').textContent = player.first_name;
    byId('last').textContent = player.last_name;
    byId('number').textContent = player.jersey_number ?? '';
    byId('role').textContent = ({P:'Portiere',D:'Difensore',C:'Centrocampista',A:'Attaccante',J:'Jolly'})[player.role_code] || '';
    byId('access').href = 'https://app.vollaunitedacademy.com/?player='+id;
    const fields = [['Anno di nascita',player.birth_year],['Convocazioni',summary.selections],['Partite giocate',summary.appearances],['Gol segnati',summary.goals]];
    for (const [label,value] of fields) {
      if (value == null) continue;
      const item = document.createElement('div'), term = document.createElement('dt'), data = document.createElement('dd');
      term.textContent = label;
      data.textContent = value;
      data.className = 'stat';
      item.append(term,data);
      byId('stats').append(item);
    }
    byId('status').hidden = true;
    byId('profile').hidden = false;
  } catch { return unavailable(); }
  {
    try {
      const params = new URLSearchParams({select:'image_data',player_id:'eq.'+id});
      const response = await fetch(base+'vu_public_profile_portraits?'+params, {headers,cache:'no-store',signal:AbortSignal.timeout(6000)});
      const [art] = response.ok ? await response.json() : [];
      if (art && /^data:image\/webp;base64,/.test(art.image_data)) {
        const image = byId('stage-preview');
        image.src = art.image_data;
        await image.decode();
        byId('stage').hidden = false;
        byId('stage').parentElement.classList.add('has-stage');
        return;
      }
    } catch { /* Fall back to the currently approved roster preview. */ }
  }
  try {
    const response = await fetch(base+'rpc/vu_public_roster_previews',{method:'POST',headers:{...headers,'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({p_ids:[id]})});
    if (!response.ok) return;
    const photo = (await response.json()).find(item=>item.player_id===id);
    if (!photo || !/^data:image\/(webp|jpeg);base64,/.test(photo.preview)) return;
    const portrait = byId('portrait');
    portrait.onload = () => { portrait.hidden = false; };
    portrait.src = photo.preview;
  } catch { /* The public portrait is optional. */ }
})();
