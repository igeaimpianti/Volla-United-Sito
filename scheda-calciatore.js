(async () => {
  const summaries = new Map([
    ['ed8334b2-7afe-4603-80fd-1e9a75b1cc52', { appearances:15, selections:17 }],
    ['04adc66c-767c-46c0-a865-c6509543a046', { appearances:14, selections:14, goals:1 }]
  ]);
  const publicPaths = new Map([
    ['ed8334b2-7afe-4603-80fd-1e9a75b1cc52', '/ivan-fiorito/'],
    ['04adc66c-767c-46c0-a865-c6509543a046', '/gabriele-igea/']
  ]);
  const legacyId = new URLSearchParams(location.search).get('player');
  const currentPath = location.pathname.replace(/\/+$/, '') + '/';
  const idInPath = [...publicPaths].find(([,url]) => url === currentPath)?.[0];
  if (!idInPath && publicPaths.has(legacyId)) {
    location.replace(publicPaths.get(legacyId) + location.hash);
    return;
  }
  const id = idInPath;
  const summary = summaries.get(id);
  const byId = key => document.getElementById(key);
  const unavailable = () => { byId('status').textContent = 'Scheda momentaneamente non disponibile.'; };
  if (!summary) return unavailable();
  const base = 'https://ceitsxrbpabphfplahve.supabase.co/rest/v1/';
  const headers = {apikey:'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b'};
  try {
    const params = new URLSearchParams({select:'first_name,last_name,jersey_number,role_code,birth_year',roster_slug:'eq.2017',player_id:'eq.'+id});
    const response = await fetch(base+'vu_public_rosters?'+params,{headers,cache:'no-store'});
    if (!response.ok) return unavailable();
    const [player] = await response.json();
    if (!player) return unavailable();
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
  if (publicPaths.get(id) === '/ivan-fiorito/') {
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
