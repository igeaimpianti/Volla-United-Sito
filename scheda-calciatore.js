(async () => {
  const slug = location.pathname.replace(/\/index\.html$/i,'').replace(/^\/+|\/+$/g,'');
  const legacyId = slug === 'scheda.html' ? new URLSearchParams(location.search).get('player') : null;
  const byId = key => document.getElementById(key);
  const unavailable = () => { byId('status').textContent = 'Scheda momentaneamente non disponibile.'; };
  const lowerSlug = /^[a-z0-9]+-[a-z0-9-]+$/;
  if (!lowerSlug.test(slug) && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(legacyId || '')) return unavailable();
  const stadiumPilot = slug === 'gabriele-igea';
  if (stadiumPilot) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/assets/gabriele-stadio.css?v=2';
    document.head.append(css);
  }

  function showStadiumEntrance(image) {
    const stage = byId('stage');
    const art = image.parentElement;
    // A cached pilot page may still contain the original decorative layers.
    art.querySelectorAll('.stage-beams,.stage-ring,.stage-jersey').forEach(layer => layer.remove());
    const number = document.createElement('span');
    number.className = 'stadium-number';
    number.setAttribute('aria-hidden', 'true');
    for (const digit of byId('number').textContent.trim()) {
      const glyph = document.createElement('span');
      glyph.textContent = digit;
      number.append(glyph);
    }
    art.insertBefore(number, image);
    image.insertAdjacentHTML('beforebegin', '<svg aria-hidden="true" class="stadium-ring" viewBox="0 0 100 100" preserveAspectRatio="none"><ellipse cx="50" cy="50" rx="49" ry="47" pathLength="100" stroke-dasharray="100 100" stroke="#ff4267" stroke-width="2.5" vector-effect="non-scaling-stroke" fill="#ca153226"/></svg>');
    stage.classList.add('stadium', 'stadium-enter');
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'stadium-replay';
    replay.textContent = '↻ Rivedi ingresso';
    replay.addEventListener('click', () => {
      stage.classList.remove('stadium-enter');
      void stage.offsetWidth;
      stage.classList.add('stadium-enter');
    });
    stage.append(replay);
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
    const [player] = await response.json();
    if (!player || !lowerSlug.test(player.profile_slug) || !/^[a-z0-9-]+$/.test(player.roster_slug)) return unavailable();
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
    byId('status').hidden = true;
    byId('profile').hidden = false;
    void renderSeasonStats(id,player.role_code);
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
        if (stadiumPilot) showStadiumEntrance(image);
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
