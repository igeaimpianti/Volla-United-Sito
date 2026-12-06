(() => {
  'use strict';
  const base = 'https://ceitsxrbpabphfplahve.supabase.co/rest/v1/vu_public_player_profiles';
  const apikey = 'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b';
  const app = 'https://app.vollaunitedacademy.com/';
  const roles = [
    ['P','PORTIERI','Portiere'], ['D','DIFENSORI','Difensore'],
    ['C','CENTROCAMPISTI','Centrocampista'], ['A','ATTACCANTI','Attaccante'],
    ['J','JOLLY','Jolly'], ['X','NON ASSEGNATO','Non assegnato'],
  ];
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const tables = new Map();
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function select(state, role) {
    state.role = role;
    let count = 0;
    for (const row of state.body.rows) {
      row.hidden = !!role && row.dataset.role !== role;
      if (row.hidden) row.style.setProperty('display', 'none', 'important');
      else row.style.removeProperty('display');
      if (!row.hidden) count++;
    }
    for (const button of state.bar.children) button.setAttribute('aria-pressed', String(button.dataset.role === role));
    state.heading.textContent = (roles.find(([id]) => id === role)?.[1] || 'TUTTI') + ' · ' + count;
  }
  function render(state, rows) {
    const counts = new Map(roles.map(([id]) => [id, 0]));
    const frag = document.createDocumentFragment();
    for (const p of rows) {
      const row = el('tr', undefined, 'vu-live-player');
      const code = counts.has(p.role_code) ? p.role_code : 'X';
      row.dataset.role = code;
      row.dataset.vuPlayerId = p.player_id;
      counts.set(code, counts.get(code) + 1);
      const number = el('td', Number.isInteger(p.jersey_number) ? String(p.jersey_number) : '–', 'vu-live-number');
      const player = el('td', undefined, 'vu-live-name');
      const name = el('a', p.last_name + ' ' + p.first_name);
      const publicProfile = /^[a-z0-9]+-[a-z0-9-]+$/.test(p.profile_slug) ? '/' + p.profile_slug + '/' : '';
      name.href = publicProfile || app + '?player=' + encodeURIComponent(p.player_id);
      if (publicProfile) name.dataset.vuPublicProfile = '';
      player.append(name);
      if (Number.isInteger(p.birth_year)) player.append(el('small', String(p.birth_year), 'vu-birth-year'));
      row.append(number, player, el('td', roles.find(([id]) => id === code)[2], 'vu-live-position'));
      frag.append(row);
    }
    state.body.replaceChildren(frag);
    state.table.hidden = rows.length === 0;
    state.bar.hidden = rows.length === 0;
    state.heading.hidden = rows.length === 0;
    state.status.textContent = rows.length ? rows.length + ' CALCIATORI · STAGIONE 2026/27' : 'Nessun calciatore pubblicato in questa rosa.';
    for (const button of state.bar.children) {
      const role = button.dataset.role;
      button.hidden = (role === 'X' || role === 'J') && !counts.get(role);
      button.lastElementChild.textContent = String(role ? counts.get(role) : rows.length);
    }
    const role = !state.initialized ? (roles.find(([id]) => counts.get(id))?.[0] || '') :
      (state.role === 'X' || state.role === 'J') && !counts.get(state.role) ? '' : state.role;
    state.initialized = true;
    select(state, role);
  }
  async function refresh(state) {
    if (document.hidden || state.loading || !state.table.isConnected || state.table.closest('[hidden]:not(table)')) return;
    state.loading = true;
    try {
      const params = new URLSearchParams({
        roster_slug: 'eq.' + state.table.dataset.vuRoster,
        select: 'player_id,first_name,last_name,birth_year,jersey_number,role_code,profile_slug',
        order: 'last_name.asc,first_name.asc,player_id.asc',
      });
      const response = await fetch(base + '?' + params, {headers:{apikey}, cache:'no-store',signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error('Roster request failed');
      const rows = await response.json();
      if (!Array.isArray(rows) || !rows.every(p => uuid.test(p.player_id) && typeof p.first_name === 'string' && typeof p.last_name === 'string')) throw new Error('Invalid roster response');
      if (!state.table.isConnected) return;
      const signature = JSON.stringify(rows);
      if (signature !== state.signature) {
        render(state, rows);
        state.signature = signature;
      }
    } catch {
      if (state.table.isConnected) {
        state.table.hidden = state.bar.hidden = state.heading.hidden = true;
        state.body.replaceChildren();
        state.signature = undefined;
        state.status.textContent = 'Rosa momentaneamente non disponibile. Riproviamo tra poco.';
      }
    } finally { state.loading = false; }
  }
  function mount(table) {
    const body = table.tBodies[0] || table.createTBody();
    const status = el('p', 'Caricamento rosa…', 'vu-live-status');
    status.setAttribute('role','status');
    const bar = el('div', undefined, 'vu-live-filter');
    bar.setAttribute('aria-label','Filtra per ruolo');
    const heading = el('h3', undefined, 'vu-live-heading');
    const state = {table,body,status,bar,heading,role:''};
    tables.set(table, state);
    const category = table.closest('#rosa');
    const hint = category?.querySelector('.hint');
    if (hint) hint.textContent = 'Tocca un nome per aprire la scheda calciatore. Il profilo completo è disponibile solo nell’area riservata.';
    const staff = document.querySelector('#staff');
    if (category && staff && !category.contains(staff) && !staff.closest('#match-staff')) {
      category.append(staff);
      staff.hidden = false;
      document.querySelectorAll('[data-tab="staff"]').forEach(button => button.remove());
      const nav = document.querySelector('.main .tabs');
      if (nav && nav.querySelectorAll('button').length === 1) nav.hidden = true;
    }
    table.hidden = bar.hidden = heading.hidden = true;
    for (const [id,label] of [['','TUTTI'],...roles]) {
      const button = el('button');
      button.type = 'button';
      button.dataset.role = id;
      button.setAttribute('aria-label', label);
      button.append(el('strong', id && id !== 'X' && id !== 'J' ? id : label),el('small'));
      button.addEventListener('click', () => select(state,id));
      bar.append(button);
    }
    table.before(status, bar, heading);
    refresh(state);
  }
  function scan() {
    for (const table of tables.keys()) if (!table.isConnected) tables.delete(table);
    document.querySelectorAll('table[data-vu-roster]').forEach(table => {
      if (!tables.has(table)) mount(table);
      else {
        const state = tables.get(table);
        if (!state.initialized && !state.attemptedVisible && !table.closest('[hidden]:not(table)')) {
          state.attemptedVisible = true;
          refresh(state);
        }
      }
    });
  }
  function refreshAll() { for (const state of tables.values()) refresh(state); }
  scan();
  new MutationObserver(scan).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',refreshAll);
  window.addEventListener('online',refreshAll);
  setInterval(refreshAll,30000);
})();
