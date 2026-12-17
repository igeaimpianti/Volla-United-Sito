(async () => {
  const slug = location.pathname.replace(/\/index\.html$/i,'').replace(/^\/+|\/+$/g,'');
  const legacyId = slug === 'scheda.html' ? new URLSearchParams(location.search).get('player') : null;
  const byId = key => document.getElementById(key);
  const unavailable = (removed = false) => {
    const status = byId('status');
    if (!removed && byId('public-summary')) {
      status.hidden = true;
      return;
    }
    status.textContent = 'Scheda momentaneamente non disponibile.';
    status.hidden = false;
    if (removed) {
      byId('public-summary')?.remove();
      document.title = 'Scheda non disponibile | Volla United Academy';
      document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex,follow');
    }
  };
  const lowerSlug = /^[a-z0-9]+-[a-z0-9-]+$/;
  if (!lowerSlug.test(slug) && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(legacyId || '')) return unavailable();
  function prepareLift() {
    const stage = byId('stage');
    const art = byId('stage-preview').parentElement;
    const deck = document.createElement('div');
    deck.className = 'lift-deck';
    deck.setAttribute('aria-hidden', 'true');
    const shaft = document.createElement('div');
    shaft.className = 'lift-shaft';
    art.append(deck, shaft);
    shaft.append(byId('stage-preview'));
    stage.classList.add('lift-stage');
    stage.hidden = false;
    stage.parentElement.classList.add('has-stage');
  }
  async function revealPlayer(source, isPreview = false) {
    const stage = byId('stage');
    const image = byId('stage-preview');
    image.src = source;
    await image.decode();
    image.alt = (isPreview ? 'Foto di ' : 'Ritratto di ') + document.title.split(' | ')[0];
    stage.classList.toggle('lift-preview', isPreview);
    const light = image.cloneNode();
    light.removeAttribute('id');
    light.alt = '';
    light.className = 'lift-light';
    image.after(light);
    stage.classList.add('lift-active');
  }
  let id;
  const base = 'https://ceitsxrbpabphfplahve.supabase.co/rest/v1/';
  const headers = {apikey:'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b'};
  function appendStat(label,value) {
    if (!Number.isSafeInteger(value) || value < 0) return false;
    const item = document.createElement('div'), term = document.createElement('dt'), data = document.createElement('dd');
    term.textContent = label;
    data.textContent = value;
    data.className = 'stat';
    item.append(term,data);
    byId('stats').append(item);
    return true;
  }
  async function renderSeasonStats(playerId, role) {
    try {
      const params = new URLSearchParams({select:'selections,appearances,goals,latest_match_date,season_year,clean_sheets',player_id:'eq.'+playerId});
      const response = await fetch(base+'vu_public_profile_season_stats?'+params, {headers,cache:'no-store',signal:AbortSignal.timeout(6000)});
      const [summary] = response.ok ? await response.json() : [];
      if (!summary) return;
      const fields = [['Convocazioni',summary.selections],['Partite giocate',summary.appearances],['Gol segnati',summary.goals]];
      if (role === 'P') fields.push(['Porte inviolate',summary.clean_sheets]);
      const rendered = fields.map(([label,value]) => appendStat(label,value)).some(Boolean);
      if (!rendered) return;
      const heading = byId('stats-heading');
      if (heading && Number.isInteger(summary.season_year)) heading.textContent = 'Stagione '+summary.season_year+'/'+String(summary.season_year+1).slice(-2);
      if (typeof summary.latest_match_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(summary.latest_match_date)) return;
      const date = new Date(summary.latest_match_date+'T12:00:00Z');
      if (!Number.isFinite(date.getTime())) return;
      byId('stats-date').textContent = 'Gare concluse registrate nell’app fino al '+date.toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Rome'})+'.';
      byId('stats-date').hidden = false;
    } catch { /* The rest of the profile is available even if stats are not. */ }
  }
  try {
    const filter = legacyId ? {player_id:'eq.'+legacyId} : {profile_slug:'eq.'+slug};
    const params = new URLSearchParams({select:'player_id,profile_slug,roster_slug,first_name,last_name,jersey_number,role_code,birth_year',...filter});
    const response = await fetch(base+'vu_public_player_profiles?'+params,{headers,cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!response.ok) return unavailable();
    const rows = await response.json();
    if (!Array.isArray(rows)) return unavailable();
    const [player] = rows;
    if (!player) return unavailable(true);
    if (!lowerSlug.test(player.profile_slug) || !/^[a-z0-9-]+$/.test(player.roster_slug)) return unavailable();
    if (legacyId) {
      location.replace('/'+player.profile_slug+'/'+location.hash);
      return;
    }
    id = player.player_id;
    const group = player.roster_slug;
    const label = group === '2021-22' ? '2021/22' : group.replace(/-/g,' ');
    const seasonAge = Number(group.slice(0,4));
    byId('category').textContent = seasonAge >= 2010 && seasonAge <= 2020 ? 'Under '+(2027-seasonAge)+' · '+label : label;
    const back = byId('back-roster');
    back.href = (group === 'juniores' || group === 'prima-squadra' ? '/'+group+'.html' : '/categorie/'+group+'.html') + '#rosa';
    back.textContent = '← Torna alla rosa ' + label;
    document.title = player.first_name+' '+player.last_name+' | Volla United Academy';
    byId('first').textContent = player.first_name;
    byId('last').textContent = player.last_name;
    byId('number').textContent = player.jersey_number ?? '';
    byId('role').textContent = ({P:'Portiere',D:'Difensore',C:'Centrocampista',A:'Attaccante',J:'Jolly'})[player.role_code] || '';
    byId('access').href = 'https://app.vollaunitedacademy.com/?player='+id;
    appendStat('Anno di nascita',player.birth_year);
    byId('public-summary')?.remove();
    byId('status').hidden = true;
    byId('profile').hidden = false;
    void renderSeasonStats(id,player.role_code);
    prepareLift();
  } catch { return unavailable(); }
  {
    try {
      const params = new URLSearchParams({select:'image_data',player_id:'eq.'+id});
      const response = await fetch(base+'vu_public_profile_portraits?'+params, {headers,cache:'no-store',signal:AbortSignal.timeout(6000)});
      const [art] = response.ok ? await response.json() : [];
      if (art && /^data:image\/webp;base64,/.test(art.image_data)) {
        await revealPlayer(art.image_data);
        return;
      }
    } catch { /* Fall back to the currently approved roster preview. */ }
  }
  try {
    const response = await fetch(base+'rpc/vu_public_roster_previews',{method:'POST',headers:{...headers,'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({p_ids:[id]})});
    const photo = response.ok && (await response.json()).find(item=>item.player_id===id);
    if (photo && /^data:image\/(webp|jpeg);base64,/.test(photo.preview)) {
      await revealPlayer(photo.preview, true);
      return;
    }
  } catch { /* The public portrait is optional. */ }
  byId('stage').hidden = true;
  byId('stage').parentElement.classList.remove('has-stage');
})();
